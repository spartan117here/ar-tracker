from datetime import datetime, timezone

from app.services.workflow_service import WorkflowState, evaluate_workflow

NOW = datetime(2026, 12, 10, 12, 0, 0, tzinfo=timezone.utc)


def _sample_recipients():
    return [
        {
            "recipient_slot": 1,
            "recipient_email": "r1@example.com",
            "recipient_order": 1,
            "role": "Needs to Acknowledge",
            "recipient_status": "Acknowledged",
            "issue_date": datetime(2026, 12, 1, 10, 0, 0, tzinfo=timezone.utc),
            "response_date": datetime(2026, 12, 1, 14, 0, 0, tzinfo=timezone.utc),
        },
        {
            "recipient_slot": 2,
            "recipient_email": "r2@example.com",
            "recipient_order": 2,
            "role": "Needs to Recommend",
            "recipient_status": "Current",
            "issue_date": datetime(2026, 12, 2, 12, 0, 0, tzinfo=timezone.utc),
            "response_date": None,
        },
        {
            "recipient_slot": 3,
            "recipient_email": "r3@example.com",
            "recipient_order": 3,
            "role": "Needs to Approve",
            "recipient_status": "Current",
            "issue_date": datetime(2026, 12, 3, 12, 0, 0, tzinfo=timezone.utc),
            "response_date": None,
        },
    ]


def test_conservative_strategy_surfaces_all_current():
    ev = evaluate_workflow("In Progress", _sample_recipients(), strategy="conservative", now=NOW)
    assert len(ev.actionable_recipients) == 2
    assert ev.recipients[0].workflow_state == WorkflowState.RESPONDED
    assert ev.recipients[0].response_hours == 4.0
    assert ev.recipients[1].pending_days == 8.0
    assert ev.recipients[2].pending_days == 7.0


def test_sequential_strategy_marks_higher_order_awaiting_turn():
    ev = evaluate_workflow("In Progress", _sample_recipients(), strategy="sequential", now=NOW)
    assert [r.recipient_email for r in ev.actionable_recipients] == ["r2@example.com"]
    assert ev.recipients[1].workflow_state == WorkflowState.PENDING_ACTION
    assert ev.recipients[2].workflow_state == WorkflowState.AWAITING_TURN


def test_parallel_by_order_supports_duplicate_orders():
    recs = _sample_recipients()
    recs[2]["recipient_order"] = 2
    ev = evaluate_workflow("In Progress", recs, strategy="parallel_by_order", now=NOW)
    assert {r.recipient_email for r in ev.actionable_recipients} == {"r2@example.com", "r3@example.com"}


def test_completed_and_cancelled_ar():
    completed = evaluate_workflow("Completed", _sample_recipients(), now=NOW)
    assert completed.actionable_recipients == []
    assert all(r.workflow_state == WorkflowState.COMPLETED for r in completed.recipients)

    cancelled = evaluate_workflow("Cancelled", _sample_recipients(), now=NOW)
    assert cancelled.actionable_recipients == []
    assert all(r.workflow_state == WorkflowState.CANCELLED for r in cancelled.recipients)


def test_missing_order_and_missing_issue_date():
    recs = [
        {
            "recipient_slot": 1,
            "recipient_email": "r1@example.com",
            "recipient_order": None,
            "role": "Needs to Review",
            "recipient_status": "Current",
            "issue_date": None,
            "response_date": None,
        }
    ]
    ev = evaluate_workflow("In Progress", recs, strategy="conservative", now=NOW)
    assert len(ev.actionable_recipients) == 1
    assert ev.actionable_recipients[0].pending_days is None
    assert "missing" in ev.actionable_recipients[0].explanation.lower()
