from collections import defaultdict
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, user_can_see_all_branches
from app.config import get_settings
from app.db.models import ARRequest, Branch, UserAccount
from app.db.session import get_db
from app.schemas.common import BranchAnalyticsItem, BranchSummary
from app.services.workflow_service import evaluate_workflow
from app.utils.datetime_utils import compute_duration_hours

router = APIRouter(prefix="/branches", tags=["Branches"])


@router.get("", response_model=list[BranchSummary])
def list_branches(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> list[BranchSummary]:
    query = select(Branch).order_by(Branch.display_order.asc(), Branch.name.asc())
    if not user_can_see_all_branches(current_user) and current_user.branch_id:
        query = query.where(Branch.id == current_user.branch_id)
    rows = db.execute(query).scalars().all()
    return [
        BranchSummary(
            id=b.id,
            code=b.code,
            name=b.name,
            city=b.city,
            is_active=b.is_active,
            display_order=b.display_order,
        )
        for b in rows
    ]


@router.get("/analytics", response_model=list[BranchAnalyticsItem])
def get_branch_analytics(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> list[BranchAnalyticsItem]:
    settings = get_settings()
    branches = db.execute(select(Branch).order_by(Branch.display_order.asc(), Branch.name.asc())).scalars().all()
    branch_map = {b.id: b for b in branches}

    query = select(ARRequest).options(joinedload(ARRequest.recipients))
    if not user_can_see_all_branches(current_user) and current_user.branch_id:
        query = query.where(ARRequest.branch_id == current_user.branch_id)
    requests = db.execute(query).unique().scalars().all()

    stats: dict = defaultdict(
        lambda: {"total": 0, "completed": 0, "in_progress": 0, "cancelled": 0, "pending_actions": 0, "completion_hours": []}
    )
    for b in branches:
        if user_can_see_all_branches(current_user) or not current_user.branch_id or b.id == current_user.branch_id:
            _ = stats[b.id]

    for ar in requests:
        key = ar.branch_id
        bucket = stats[key]
        bucket["total"] += 1
        st = (ar.overall_status or "").strip().lower()
        if st == "completed":
            bucket["completed"] += 1
            resp_dates = [r.response_date for r in ar.recipients if r.response_date is not None]
            end_dt = max(resp_dates) if resp_dates else None
            hrs = compute_duration_hours(ar.submitted_at, end_dt) if end_dt else None
            if hrs is not None:
                bucket["completion_hours"].append(hrs)
        elif st in ("cancelled", "canceled"):
            bucket["cancelled"] += 1
        elif st == "in progress":
            bucket["in_progress"] += 1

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
        eval_res = evaluate_workflow(ar.overall_status, rec_dicts, strategy=settings.WORKFLOW_STRATEGY)
        bucket["pending_actions"] += len(eval_res.actionable_recipients)

    items: list[BranchAnalyticsItem] = []
    for key, d in stats.items():
        b = branch_map.get(key) if key is not None else None
        items.append(
            BranchAnalyticsItem(
                branch_id=key,
                branch_code=b.code if b else "UNMAPPED",
                branch_name=b.name if b else "Unmapped Branch",
                total_requests=d["total"],
                completed_count=d["completed"],
                in_progress_count=d["in_progress"],
                cancelled_count=d["cancelled"],
                pending_recipient_actions=d["pending_actions"],
                average_completion_hours=(
                    round(sum(d["completion_hours"]) / len(d["completion_hours"]), 2)
                    if d["completion_hours"]
                    else None
                ),
            )
        )
    return items
