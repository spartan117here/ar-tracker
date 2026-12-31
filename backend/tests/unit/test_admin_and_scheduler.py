from uuid import uuid4
from datetime import datetime, timezone

from app.core.permissions import (
    can_manage_sync,
    can_view_all_branches,
    can_view_private_messages,
)
from app.schemas.common import BranchCreateRequest, BranchRequestorMappingCreate, DeadLetterItem
from app.sync import scheduler


def test_role_permissions_matrix():
    assert can_manage_sync("administrator") is True
    assert can_manage_sync("agm") is False
    assert can_manage_sync("manager") is False

    assert can_view_private_messages("administrator") is True
    assert can_view_private_messages("agm") is True
    assert can_view_private_messages("manager") is False

    assert can_view_all_branches("administrator") is True
    assert can_view_all_branches("agm") is True
    assert can_view_all_branches("manager") is False


def test_branch_and_dead_letter_schemas():
    bc = BranchCreateRequest(code="CHN", name="Chennai", city="Chennai", display_order=1)
    assert bc.code == "CHN"

    bm = BranchRequestorMappingCreate(
        branch_id=uuid4(),
        requestor_email="user@example.com",
        is_verified=True,
    )
    assert bm.is_verified is True

    dl = DeadLetterItem(
        id=uuid4(),
        source="webhook",
        error_message="Missing Response Id",
        retry_count=1,
        max_retries=5,
        status="pending_retry",
        created_at=datetime.now(timezone.utc),
    )
    assert dl.status == "pending_retry"


def test_scheduler_skips_when_lock_is_held(monkeypatch):
    called = False

    def fake_run(_db):
        nonlocal called
        called = True
        return {"status": "completed"}

    monkeypatch.setattr(scheduler, "run_reconciliation", fake_run)
    assert scheduler._job_lock.acquire(blocking=False) is True
    try:
        scheduler._reconciliation_job()
        assert called is False
    finally:
        scheduler._job_lock.release()
