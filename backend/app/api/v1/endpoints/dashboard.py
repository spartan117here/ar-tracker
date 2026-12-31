from collections import Counter
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, user_can_see_all_branches
from app.config import get_settings
from app.db.models import ARActivityHistory, ARRequest, UserAccount
from app.db.session import get_db
from app.schemas.common import ActivityHistoryItem, DashboardOverviewResponse
from app.services.workflow_service import evaluate_workflow
from app.utils.datetime_utils import compute_duration_days, compute_duration_hours

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/overview", response_model=DashboardOverviewResponse)
def get_dashboard_overview(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    recent_limit: int = Query(15, ge=1, le=50),
) -> DashboardOverviewResponse:
    settings = get_settings()
    query = select(ARRequest).options(joinedload(ARRequest.recipients), joinedload(ARRequest.branch))
    if not user_can_see_all_branches(current_user) and current_user.branch_id:
        query = query.where(ARRequest.branch_id == current_user.branch_id)
    if date_from:
        query = query.where(ARRequest.submitted_at >= date_from)
    if date_to:
        query = query.where(ARRequest.submitted_at <= date_to)

    requests = db.execute(query).unique().scalars().all()

    status_counts: Counter[str] = Counter()
    branch_counts: Counter[str] = Counter()
    in_progress = 0
    completed = 0
    cancelled = 0
    pending_actions = 0
    completion_hours: list[float] = []
    oldest_outstanding = None
    oldest_days: float | None = None

    for ar in requests:
        st_label = ar.overall_status or "Unknown"
        status_counts[st_label] += 1
        branch_counts[ar.branch.name if ar.branch else "Unmapped"] += 1

        st_norm = st_label.strip().lower()
        if st_norm in ("complete", "completed"):
            completed += 1
            resp_dates = [r.response_date for r in ar.recipients if r.response_date is not None]
            if resp_dates:
                hrs = compute_duration_hours(ar.submitted_at, max(resp_dates))
                if hrs is not None:
                    completion_hours.append(hrs)
        elif st_norm in ("cancelled", "canceled"):
            cancelled += 1
        elif st_norm in ("in progress", "more info requested"):
            in_progress += 1
            days_open = compute_duration_days(ar.submitted_at, None)
            if days_open is not None and (oldest_days is None or days_open > oldest_days):
                oldest_days = days_open
                oldest_outstanding = {
                    "id": str(ar.id),
                    "request_number": ar.request_number,
                    "requestor_email": ar.requestor_email,
                    "branch_name": ar.branch.name if ar.branch else None,
                    "days_open": days_open,
                    "submitted_at": ar.submitted_at.isoformat() if ar.submitted_at else None,
                }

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
        pending_actions += len(eval_res.actionable_recipients)

    recent_rows = (
        db.execute(
            select(ARActivityHistory)
            .order_by(ARActivityHistory.event_timestamp.desc())
            .limit(recent_limit)
        )
        .scalars()
        .all()
    )

    return DashboardOverviewResponse(
        total_requests=len(requests),
        in_progress_count=in_progress,
        completed_count=completed,
        cancelled_count=cancelled,
        pending_recipient_actions=pending_actions,
        average_completion_hours=(
            round(sum(completion_hours) / len(completion_hours), 2) if completion_hours else None
        ),
        oldest_outstanding_request=oldest_outstanding,
        status_distribution=[{"status": k, "count": v} for k, v in status_counts.most_common()],
        branch_distribution=[{"branch": k, "count": v} for k, v in branch_counts.most_common()],
        recent_activity=[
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
            for row in recent_rows
        ],
        workflow_strategy=settings.WORKFLOW_STRATEGY,
    )
