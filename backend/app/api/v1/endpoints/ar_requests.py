from datetime import datetime, timezone
from math import ceil
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, user_can_see_all_branches, user_can_see_private_messages
from app.config import get_settings
from app.db.models import ARActivityHistory, ARRecipient, ARRequest, ARRevisionHistory, UserAccount
from app.db.session import get_db
from app.schemas.common import (
    ActivityHistoryItem,
    ARRecipientOut,
    ARRequestDetail,
    ARRequestListItem,
    ARRequestListResponse,
    PaginatedMeta,
    RevisionHistoryItem,
)
from app.services.workflow_service import evaluate_workflow

router = APIRouter(prefix="/ar-requests", tags=["AR Requests"])


def _recipients_to_dicts(recipients: list[ARRecipient]) -> list[dict[str, Any]]:
    return [
        {
            "recipient_slot": r.recipient_slot,
            "recipient_email": r.recipient_email,
            "recipient_order": r.recipient_order,
            "role": r.role,
            "recipient_status": r.recipient_status,
            "issue_date": r.issue_date,
            "response_date": r.response_date,
        }
        for r in recipients
    ]


def _serialize_list_item(ar: ARRequest, strategy: str) -> ARRequestListItem:
    evaluation = evaluate_workflow(ar.overall_status, _recipients_to_dicts(ar.recipients), strategy=strategy)
    pending_days_list = [r.pending_days for r in evaluation.actionable_recipients if r.pending_days is not None]
    return ARRequestListItem(
        id=ar.id,
        response_id=ar.response_id,
        request_number=ar.request_number,
        revision_number=ar.revision_number,
        overall_status=ar.overall_status,
        branch_id=ar.branch_id,
        branch_name=ar.branch.name if ar.branch else None,
        requestor_email=ar.requestor_email,
        submitted_at=ar.submitted_at,
        total_recipients=ar.total_recipients if ar.total_recipients is not None else len(ar.recipients),
        current_pending_recipients=[r.recipient_email for r in evaluation.actionable_recipients],
        current_pending_roles=[r.role for r in evaluation.actionable_recipients if r.role],
        max_pending_days=max(pending_days_list) if pending_days_list else None,
        updated_at=ar.updated_at,
    )


def _get_accessible_request(db: Session, request_id: UUID, current_user: UserAccount) -> ARRequest:
    ar = (
        db.execute(
            select(ARRequest)
            .options(joinedload(ARRequest.recipients), joinedload(ARRequest.branch))
            .where(ARRequest.id == request_id)
        )
        .unique()
        .scalar_one_or_none()
    )
    if ar is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "not_found", "message": "AR request not found"},
        )
    if not user_can_see_all_branches(current_user) and current_user.branch_id:
        if ar.branch_id != current_user.branch_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "forbidden", "message": "Access restricted to your assigned branch"},
            )
    return ar


@router.get("", response_model=ARRequestListResponse)
def list_ar_requests(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    search: str | None = None,
    overall_status: str | None = None,
    branch_id: UUID | None = None,
    requestor: str | None = None,
    recipient: str | None = None,
    role: str | None = None,
    request_number: str | None = None,
    revision_number: int | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    sort_by: str = Query("submitted_at", pattern="^(submitted_at|request_number|updated_at|overall_status|revision_number)$"),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
) -> ARRequestListResponse:
    settings = get_settings()
    query = select(ARRequest).options(joinedload(ARRequest.recipients), joinedload(ARRequest.branch))

    if not user_can_see_all_branches(current_user) and current_user.branch_id:
        query = query.where(ARRequest.branch_id == current_user.branch_id)
    elif branch_id:
        query = query.where(ARRequest.branch_id == branch_id)

    if overall_status:
        query = query.where(ARRequest.overall_status == overall_status)
    if requestor:
        query = query.where(ARRequest.requestor_email.ilike(f"%{requestor.strip()}%"))
    if request_number:
        query = query.where(ARRequest.request_number.ilike(f"%{request_number.strip()}%"))
    if revision_number is not None:
        query = query.where(ARRequest.revision_number == revision_number)
    if date_from:
        query = query.where(ARRequest.submitted_at >= date_from)
    if date_to:
        query = query.where(ARRequest.submitted_at <= date_to)

    if search:
        term = f"%{search.strip()}%"
        query = query.where(
            or_(
                ARRequest.request_number.ilike(term),
                ARRequest.requestor_email.ilike(term),
                ARRequest.response_id.ilike(term),
            )
        )

    if recipient or role:
        rec_subq = select(ARRecipient.ar_request_id)
        if recipient:
            rec_subq = rec_subq.where(ARRecipient.recipient_email.ilike(f"%{recipient.strip()}%"))
        if role:
            rec_subq = rec_subq.where(ARRecipient.role.ilike(f"%{role.strip()}%"))
        query = query.where(ARRequest.id.in_(rec_subq))

    count_query = select(func.count()).select_from(query.with_only_columns(ARRequest.id).distinct().subquery())
    total = db.execute(count_query).scalar_one()

    sort_col = getattr(ARRequest, sort_by)
    order_expr = asc(sort_col) if sort_dir == "asc" else desc(sort_col)
    if sort_by == "submitted_at":
        order_expr = order_expr.nulls_last()

    rows = (
        db.execute(
            query.order_by(order_expr)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .scalars()
        .all()
    )

    items = [_serialize_list_item(ar, settings.WORKFLOW_STRATEGY) for ar in rows]
    total_pages = ceil(total / page_size) if total else 0
    return ARRequestListResponse(
        items=items,
        meta=PaginatedMeta(page=page, page_size=page_size, total=total, total_pages=total_pages),
    )


@router.get("/{request_id}", response_model=ARRequestDetail)
def get_ar_request_detail(
    request_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> ARRequestDetail:
    settings = get_settings()
    ar = _get_accessible_request(db, request_id, current_user)
    include_private = user_can_see_private_messages(current_user)
    evaluation = evaluate_workflow(ar.overall_status, _recipients_to_dicts(ar.recipients), strategy=settings.WORKFLOW_STRATEGY)
    interp_by_slot = {i.recipient_slot: i for i in evaluation.recipients}

    recipient_outs: list[ARRecipientOut] = []
    for r in sorted(ar.recipients, key=lambda x: (x.recipient_order if x.recipient_order is not None else 9999, x.recipient_slot)):
        interp = interp_by_slot[r.recipient_slot]
        recipient_outs.append(
            ARRecipientOut(
                id=r.id,
                recipient_slot=r.recipient_slot,
                participant_id=r.participant_id,
                recipient_email=r.recipient_email,
                recipient_order=r.recipient_order,
                role=r.role,
                recipient_status=r.recipient_status,
                workflow_state=interp.workflow_state.value,
                is_actionable=interp.is_actionable,
                pending_days=interp.pending_days,
                pending_hours=interp.pending_hours,
                response_hours=interp.response_hours,
                explanation=interp.explanation,
                issue_date=r.issue_date,
                response_date=r.response_date,
                comment=r.comment,
                private_message=r.private_message if include_private else None,
            )
        )

    base = _serialize_list_item(ar, settings.WORKFLOW_STRATEGY)
    return ARRequestDetail(
        **base.model_dump(),
        requestor_participant_id=ar.requestor_participant_id,
        edit_response_url=ar.edit_response_url,
        source_row_number=ar.source_row_number,
        source_sheet_identifier=ar.source_sheet_identifier,
        workflow_strategy=evaluation.strategy,
        workflow_summary=evaluation.summary_explanation,
        recipients=recipient_outs,
    )


@router.get("/{request_id}/recipients", response_model=list[ARRecipientOut])
def get_ar_request_recipients(
    request_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> list[ARRecipientOut]:
    detail = get_ar_request_detail(request_id, db, current_user)
    return detail.recipients


@router.get("/{request_id}/history", response_model=list[ActivityHistoryItem])
def get_ar_request_history(
    request_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> list[ActivityHistoryItem]:
    ar = _get_accessible_request(db, request_id, current_user)
    rows = (
        db.execute(
            select(ARActivityHistory)
            .where(ARActivityHistory.ar_request_id == ar.id)
            .order_by(ARActivityHistory.event_timestamp.desc())
        )
        .scalars()
        .all()
    )
    return [
        ActivityHistoryItem(
            id=row.id,
            ar_recipient_id=row.ar_recipient_id,
            field_changed=row.field_changed,
            previous_value=row.previous_value,
            new_value=row.new_value,
            source_response_id=row.source_response_id,
            change_origin=row.change_origin,
            event_timestamp=row.event_timestamp,
        )
        for row in rows
    ]


@router.get("/{request_id}/revisions", response_model=list[RevisionHistoryItem])
def get_ar_request_revisions(
    request_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> list[RevisionHistoryItem]:
    ar = _get_accessible_request(db, request_id, current_user)
    rows = (
        db.execute(
            select(ARRevisionHistory)
            .where(ARRevisionHistory.request_number == ar.request_number)
            .order_by(ARRevisionHistory.revision_number.asc(), ARRevisionHistory.revision_detected_at.asc())
        )
        .scalars()
        .all()
    )
    return [
        RevisionHistoryItem(
            id=row.id,
            request_number=row.request_number,
            ar_request_id=row.ar_request_id,
            previous_ar_request_id=row.previous_ar_request_id,
            revision_number=row.revision_number,
            source_response_id=row.source_response_id,
            overall_status_snapshot=row.overall_status_snapshot,
            change_summary=row.change_summary,
            revision_detected_at=row.revision_detected_at,
        )
        for row in rows
    ]
