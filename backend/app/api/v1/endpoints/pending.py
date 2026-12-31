from collections import defaultdict
from datetime import datetime
from math import ceil
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, user_can_see_all_branches
from app.config import get_settings
from app.db.models import ARRequest, UserAccount
from app.db.session import get_db
from app.schemas.common import (
    PaginatedMeta,
    PendingItem,
    PendingListResponse,
    PendingRecipientSummary,
    RecipientAnalyticsItem,
)
from app.services.workflow_service import WorkflowState, evaluate_workflow

router = APIRouter(tags=["Pending Tracker & Recipient Analytics"])


def _load_requests(
    db: Session,
    current_user: UserAccount,
    branch_id: UUID | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
) -> list[ARRequest]:
    query = select(ARRequest).options(joinedload(ARRequest.recipients), joinedload(ARRequest.branch))
    if not user_can_see_all_branches(current_user) and current_user.branch_id:
        query = query.where(ARRequest.branch_id == current_user.branch_id)
    elif branch_id:
        query = query.where(ARRequest.branch_id == branch_id)
    if date_from:
        query = query.where(ARRequest.submitted_at >= date_from)
    if date_to:
        query = query.where(ARRequest.submitted_at <= date_to)
    return db.execute(query).unique().scalars().all()


@router.get("/pending", response_model=PendingListResponse)
def list_pending_actions(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    person: str | None = None,
    branch_id: UUID | None = None,
    role: str | None = None,
    min_days_pending: float | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
) -> PendingListResponse:
    settings = get_settings()
    requests = _load_requests(db, current_user, branch_id=branch_id, date_from=date_from, date_to=date_to)
    pending_items: list[PendingItem] = []

    for ar in requests:
        rec_dicts = [
            {
                "recipient_slot": r.recipient_slot,
                "recipient_email": r.recipient_email,
                "recipient_order": r.recipient_order,
                "role": r.role,
                "recipient_status": r.recipient_status,
                "issue_date": r.issue_date,
                "response_date": r.response_date,
            }
            for r in ar.recipients
        ]
        eval_result = evaluate_workflow(ar.overall_status, rec_dicts, strategy=settings.WORKFLOW_STRATEGY)
        rec_by_slot = {r.recipient_slot: r for r in ar.recipients}
        for act in eval_result.actionable_recipients:
            if person and person.strip().lower() not in act.recipient_email.lower():
                continue
            if role and (not act.role or role.strip().lower() not in act.role.lower()):
                continue
            if min_days_pending is not None and (act.pending_days is None or act.pending_days < min_days_pending):
                continue
            src = rec_by_slot.get(act.recipient_slot)
            pending_items.append(
                PendingItem(
                    ar_request_id=ar.id,
                    request_number=ar.request_number,
                    revision_number=ar.revision_number,
                    branch_name=ar.branch.name if ar.branch else None,
                    requestor_email=ar.requestor_email,
                    recipient_email=act.recipient_email,
                    role=act.role,
                    issue_date=src.issue_date if src else None,
                    days_pending=act.pending_days,
                    recipient_status=act.source_status,
                    workflow_state=act.workflow_state.value,
                    overall_status=ar.overall_status,
                    explanation=act.explanation,
                )
            )

    pending_items.sort(key=lambda x: (x.days_pending is None, -(x.days_pending or 0)))
    total = len(pending_items)
    start = (page - 1) * page_size
    page_items = pending_items[start : start + page_size]
    return PendingListResponse(
        items=page_items,
        meta=PaginatedMeta(page=page, page_size=page_size, total=total, total_pages=ceil(total / page_size) if total else 0),
    )


@router.get("/pending/recipients", response_model=list[PendingRecipientSummary])
def list_pending_by_recipient(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
    branch_id: UUID | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
) -> list[PendingRecipientSummary]:
    settings = get_settings()
    requests = _load_requests(db, current_user, branch_id=branch_id, date_from=date_from, date_to=date_to)
    buckets: dict[str, dict] = defaultdict(
        lambda: {
            "pending_count": 0,
            "completed_count": 0,
            "roles": defaultdict(int),
            "pending_days": [],
            "oldest_days": None,
            "oldest_request": None,
        }
    )

    for ar in requests:
        rec_dicts = [
            {
                "recipient_slot": r.recipient_slot,
                "recipient_email": r.recipient_email,
                "recipient_order": r.recipient_order,
                "role": r.role,
                "recipient_status": r.recipient_status,
                "issue_date": r.issue_date,
                "response_date": r.response_date,
            }
            for r in ar.recipients
        ]
        eval_result = evaluate_workflow(ar.overall_status, rec_dicts, strategy=settings.WORKFLOW_STRATEGY)
        for interp in eval_result.recipients:
            b = buckets[interp.recipient_email]
            if interp.role:
                b["roles"][interp.role] += 1
            if interp.is_actionable:
                b["pending_count"] += 1
                if interp.pending_days is not None:
                    b["pending_days"].append(interp.pending_days)
                    if b["oldest_days"] is None or interp.pending_days > b["oldest_days"]:
                        b["oldest_days"] = interp.pending_days
                        b["oldest_request"] = ar.request_number
            elif interp.workflow_state in (WorkflowState.RESPONDED, WorkflowState.COMPLETED):
                b["completed_count"] += 1

    summaries = [
        PendingRecipientSummary(
            recipient_email=email,
            pending_count=data["pending_count"],
            completed_count=data["completed_count"],
            role_distribution=dict(data["roles"]),
            oldest_pending_days=data["oldest_days"],
            oldest_request_number=data["oldest_request"],
            average_pending_days=(
                round(sum(data["pending_days"]) / len(data["pending_days"]), 2)
                if data["pending_days"]
                else None
            ),
        )
        for email, data in buckets.items()
    ]
    summaries.sort(key=lambda s: (-s.pending_count, -(s.oldest_pending_days or 0), s.recipient_email))
    return summaries


@router.get("/recipients/analytics", response_model=list[RecipientAnalyticsItem])
def get_recipient_analytics(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
    long_pending_threshold_days: float = Query(7.0, ge=0),
) -> list[RecipientAnalyticsItem]:
    settings = get_settings()
    requests = _load_requests(db, current_user)
    buckets: dict[str, dict] = defaultdict(
        lambda: {
            "total": 0,
            "pending": 0,
            "completed": 0,
            "response_hours": [],
            "long_pending": 0,
            "roles": defaultdict(int),
        }
    )

    for ar in requests:
        rec_dicts = [
            {
                "recipient_slot": r.recipient_slot,
                "recipient_email": r.recipient_email,
                "recipient_order": r.recipient_order,
                "role": r.role,
                "recipient_status": r.recipient_status,
                "issue_date": r.issue_date,
                "response_date": r.response_date,
            }
            for r in ar.recipients
        ]
        eval_result = evaluate_workflow(ar.overall_status, rec_dicts, strategy=settings.WORKFLOW_STRATEGY)
        for interp in eval_result.recipients:
            b = buckets[interp.recipient_email]
            b["total"] += 1
            if interp.role:
                b["roles"][interp.role] += 1
            if interp.is_actionable:
                b["pending"] += 1
                if interp.pending_days is not None and interp.pending_days >= long_pending_threshold_days:
                    b["long_pending"] += 1
            elif interp.workflow_state in (WorkflowState.RESPONDED, WorkflowState.COMPLETED):
                b["completed"] += 1
            if interp.response_hours is not None:
                b["response_hours"].append(interp.response_hours)

    items = [
        RecipientAnalyticsItem(
            recipient_email=email,
            total_assigned=d["total"],
            pending_count=d["pending"],
            completed_count=d["completed"],
            average_response_hours=(
                round(sum(d["response_hours"]) / len(d["response_hours"]), 2)
                if d["response_hours"]
                else None
            ),
            long_pending_count=d["long_pending"],
            role_breakdown=dict(d["roles"]),
        )
        for email, d in buckets.items()
    ]
    items.sort(key=lambda x: (-x.pending_count, -x.total_assigned))
    return items
