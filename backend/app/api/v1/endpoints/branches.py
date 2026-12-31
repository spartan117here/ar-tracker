from collections import defaultdict
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_sync_admin, user_can_see_all_branches
from app.config import get_settings
from app.db.models import ARRequest, Branch, BranchRequestorMapping, UserAccount
from app.db.session import get_db
from app.schemas.common import (
    BranchAnalyticsItem,
    BranchCreateRequest,
    BranchRequestorMappingCreate,
    BranchRequestorMappingOut,
    BranchSummary,
)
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


@router.post("", response_model=BranchSummary, status_code=status.HTTP_201_CREATED)
def create_branch(
    payload: BranchCreateRequest,
    db: Annotated[Session, Depends(get_db)],
    admin_user: Annotated[UserAccount, Depends(require_sync_admin)],
) -> BranchSummary:
    code = payload.code.strip().upper()
    name = payload.name.strip()
    existing = db.execute(
        select(Branch).where((Branch.code == code) | (Branch.name == name))
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "branch_exists", "message": "A branch with that code or name already exists."},
        )
    branch = Branch(
        code=code,
        name=name,
        city=payload.city.strip() if payload.city else None,
        display_order=payload.display_order,
        is_active=True,
    )
    db.add(branch)
    db.commit()
    db.refresh(branch)
    return BranchSummary(
        id=branch.id,
        code=branch.code,
        name=branch.name,
        city=branch.city,
        is_active=branch.is_active,
        display_order=branch.display_order,
    )


@router.get("/mappings", response_model=list[BranchRequestorMappingOut])
def list_branch_mappings(
    db: Annotated[Session, Depends(get_db)],
    admin_user: Annotated[UserAccount, Depends(require_sync_admin)],
) -> list[BranchRequestorMappingOut]:
    rows = (
        db.execute(
            select(BranchRequestorMapping)
            .options(joinedload(BranchRequestorMapping.branch))
            .order_by(BranchRequestorMapping.requestor_email.asc())
        )
        .unique()
        .scalars()
        .all()
    )
    return [
        BranchRequestorMappingOut(
            id=r.id,
            branch_id=r.branch_id,
            branch_name=r.branch.name if r.branch else "Unknown",
            requestor_email=r.requestor_email,
            is_verified=r.is_verified,
            notes=r.notes,
            updated_at=r.updated_at,
        )
        for r in rows
    ]


@router.post("/mappings", response_model=BranchRequestorMappingOut, status_code=status.HTTP_201_CREATED)
def upsert_branch_mapping(
    payload: BranchRequestorMappingCreate,
    db: Annotated[Session, Depends(get_db)],
    admin_user: Annotated[UserAccount, Depends(require_sync_admin)],
) -> BranchRequestorMappingOut:
    branch = db.execute(select(Branch).where(Branch.id == payload.branch_id)).scalar_one_or_none()
    if branch is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "branch_not_found", "message": "Selected branch does not exist."},
        )
    email_norm = payload.requestor_email.strip().lower()
    mapping = db.execute(
        select(BranchRequestorMapping).where(BranchRequestorMapping.requestor_email == email_norm)
    ).scalar_one_or_none()
    if mapping is None:
        mapping = BranchRequestorMapping(
            branch_id=branch.id,
            requestor_email=email_norm,
            is_verified=payload.is_verified,
            notes=payload.notes,
        )
        db.add(mapping)
    else:
        mapping.branch_id = branch.id
        mapping.is_verified = payload.is_verified
        mapping.notes = payload.notes

    # Update matching existing AR requests when mapping is verified
    if payload.is_verified:
        matching_reqs = (
            db.execute(select(ARRequest).where(ARRequest.requestor_email == email_norm))
            .scalars()
            .all()
        )
        for ar in matching_reqs:
            ar.branch_id = branch.id

    db.commit()
    db.refresh(mapping)
    return BranchRequestorMappingOut(
        id=mapping.id,
        branch_id=branch.id,
        branch_name=branch.name,
        requestor_email=mapping.requestor_email,
        is_verified=mapping.is_verified,
        notes=mapping.notes,
        updated_at=mapping.updated_at,
    )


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
        if st in ("complete", "completed"):
            bucket["completed"] += 1
            resp_dates = [r.response_date for r in ar.recipients if r.response_date is not None]
            end_dt = max(resp_dates) if resp_dates else None
            hrs = compute_duration_hours(ar.submitted_at, end_dt) if end_dt else None
            if hrs is not None:
                bucket["completion_hours"].append(hrs)
        elif st in ("cancelled", "canceled"):
            bucket["cancelled"] += 1
        elif st in ("in progress", "more info requested"):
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
