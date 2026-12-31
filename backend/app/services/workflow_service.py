"""Explainable workflow interpretation service for AR requests and recipients.

Supports configurable strategies:
- 'conservative' (default): preserves source status verbatim without falsely claiming
  sequential blocking until real spreadsheet rules are verified.
- 'sequential': treats the lowest-order unresolved 'Current' recipient as actionable
  and higher-order unresolved recipients as 'awaiting_turn'.
- 'parallel_by_order': treats all unresolved 'Current' recipients sharing the lowest
  unresolved order number as actionable simultaneously.
"""

from dataclasses import dataclass
from datetime import datetime, timezone
from enum import StrEnum
from typing import Any

from app.utils.datetime_utils import compute_duration_days, compute_duration_hours


class WorkflowState(StrEnum):
    PENDING_ACTION = "pending_action"
    AWAITING_TURN = "awaiting_turn"
    RESPONDED = "responded"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


_OVERALL_COMPLETED = {"complete", "completed", "approved", "closed"}
_OVERALL_CANCELLED = {"cancelled", "canceled", "rejected"}
_RECIPIENT_CURRENT = {"current"}
_RECIPIENT_DONE = {"completed", "approved", "acknowledged", "recommended", "responded", "declined", "rejected"}


@dataclass
class InterpretedRecipient:
    recipient_slot: int
    recipient_email: str
    recipient_order: int | None
    role: str | None
    source_status: str | None
    workflow_state: WorkflowState
    is_actionable: bool
    pending_days: float | None
    pending_hours: float | None
    response_hours: float | None
    explanation: str


@dataclass
class WorkflowEvaluation:
    overall_status: str
    strategy: str
    actionable_recipients: list[InterpretedRecipient]
    recipients: list[InterpretedRecipient]
    summary_explanation: str


def _is_responded(rec: dict[str, Any]) -> bool:
    status_norm = (rec.get("recipient_status") or "").strip().lower()
    if status_norm in _RECIPIENT_DONE:
        return True
    # Only treat response_date as responded if status isn't explicitly 'Current'
    if status_norm not in _RECIPIENT_CURRENT and rec.get("response_date") is not None:
        return True
    return False


def evaluate_workflow(
    overall_status: str,
    recipients: list[dict[str, Any]],
    *,
    strategy: str = "conservative",
    now: datetime | None = None,
) -> WorkflowEvaluation:
    """Interpret AR workflow state with explainable reasons."""
    ref_now = now or datetime.now(timezone.utc)
    overall_norm = (overall_status or "").strip().lower()

    if overall_norm in _OVERALL_CANCELLED:
        interpreted = [
            InterpretedRecipient(
                recipient_slot=r.get("recipient_slot", 0),
                recipient_email=r.get("recipient_email", ""),
                recipient_order=r.get("recipient_order"),
                role=r.get("role"),
                source_status=r.get("recipient_status"),
                workflow_state=WorkflowState.CANCELLED,
                is_actionable=False,
                pending_days=None,
                pending_hours=None,
                response_hours=compute_duration_hours(r.get("issue_date"), r.get("response_date"), now=ref_now)
                if r.get("response_date")
                else None,
                explanation=f"Overall AR status is '{overall_status}'.",
            )
            for r in recipients
        ]
        return WorkflowEvaluation(
            overall_status=overall_status,
            strategy=strategy,
            actionable_recipients=[],
            recipients=interpreted,
            summary_explanation=f"Request is cancelled (overall status: {overall_status}).",
        )

    if overall_norm in _OVERALL_COMPLETED:
        interpreted = [
            InterpretedRecipient(
                recipient_slot=r.get("recipient_slot", 0),
                recipient_email=r.get("recipient_email", ""),
                recipient_order=r.get("recipient_order"),
                role=r.get("role"),
                source_status=r.get("recipient_status"),
                workflow_state=WorkflowState.COMPLETED,
                is_actionable=False,
                pending_days=None,
                pending_hours=None,
                response_hours=compute_duration_hours(r.get("issue_date"), r.get("response_date"), now=ref_now)
                if r.get("response_date")
                else None,
                explanation=f"Overall AR status is '{overall_status}'.",
            )
            for r in recipients
        ]
        return WorkflowEvaluation(
            overall_status=overall_status,
            strategy=strategy,
            actionable_recipients=[],
            recipients=interpreted,
            summary_explanation=f"Request is completed (overall status: {overall_status}).",
        )

    # Identify unresolved recipients and determine minimum order among 'Current' recipients
    current_orders = [
        r["recipient_order"]
        for r in recipients
        if not _is_responded(r)
        and (r.get("recipient_status") or "").strip().lower() in _RECIPIENT_CURRENT
        and r.get("recipient_order") is not None
    ]
    min_current_order = min(current_orders) if current_orders else None

    interpreted_list: list[InterpretedRecipient] = []
    actionable: list[InterpretedRecipient] = []
    first_sequential_chosen = False

    ordered_for_eval = sorted(
        recipients,
        key=lambda r: (
            r.get("recipient_order") if r.get("recipient_order") is not None else 9999,
            r.get("recipient_slot", 9999),
        ),
    )

    for r in ordered_for_eval:
        status_raw = r.get("recipient_status")
        status_norm = (status_raw or "").strip().lower()
        order = r.get("recipient_order")
        issue_date = r.get("issue_date")
        response_date = r.get("response_date")

        if _is_responded(r):
            state = WorkflowState.RESPONDED
            is_act = False
            pending_days = None
            pending_hours = None
            resp_hours = compute_duration_hours(issue_date, response_date, now=ref_now) if response_date else None
            explanation = (
                f"Recipient has responded (source status: '{status_raw or 'N/A'}')."
            )
        elif status_norm in _RECIPIENT_CURRENT:
            if strategy == "conservative":
                # Do not falsely classify as uniquely blocking; reflect source 'Current' status
                state = WorkflowState.PENDING_ACTION
                is_act = True
                explanation = (
                    f"Source status is '{status_raw}' (conservative strategy: all 'Current' "
                    f"recipients are surfaced pending verification of exact sequential/parallel rules)."
                )
            elif strategy == "sequential":
                if not first_sequential_chosen and (min_current_order is None or order == min_current_order):
                    first_sequential_chosen = True
                    state = WorkflowState.PENDING_ACTION
                    is_act = True
                    explanation = (
                        f"Lowest active order ({order if order is not None else 'unassigned'}) "
                        f"with source status '{status_raw}'."
                    )
                else:
                    state = WorkflowState.AWAITING_TURN
                    is_act = False
                    explanation = (
                        f"Source status is '{status_raw}', awaiting earlier workflow order "
                        f"({min_current_order})."
                    )
            else:  # parallel_by_order
                if min_current_order is None or order == min_current_order:
                    state = WorkflowState.PENDING_ACTION
                    is_act = True
                    explanation = (
                        f"Active in parallel stage (order {order if order is not None else 'unassigned'}) "
                        f"with source status '{status_raw}'."
                    )
                else:
                    state = WorkflowState.AWAITING_TURN
                    is_act = False
                    explanation = (
                        f"Source status is '{status_raw}', awaiting completion of order {min_current_order}."
                    )

            pending_hours = compute_duration_hours(issue_date, None, now=ref_now) if is_act else None
            pending_days = compute_duration_days(issue_date, None, now=ref_now) if is_act else None
            resp_hours = None
            if is_act and issue_date is None:
                explanation += " Issue date missing; pending duration unavailable."
        else:
            state = WorkflowState.AWAITING_TURN
            is_act = False
            pending_hours = None
            pending_days = None
            resp_hours = None
            explanation = (
                f"Recipient not marked 'Current' (source status: '{status_raw or 'blank'}')."
            )

        item = InterpretedRecipient(
            recipient_slot=r.get("recipient_slot", 0),
            recipient_email=r.get("recipient_email", ""),
            recipient_order=order,
            role=r.get("role"),
            source_status=status_raw,
            workflow_state=state,
            is_actionable=is_act,
            pending_days=pending_days,
            pending_hours=pending_hours,
            response_hours=resp_hours,
            explanation=explanation,
        )
        interpreted_list.append(item)
        if is_act:
            actionable.append(item)

    if actionable:
        names = ", ".join(a.recipient_email for a in actionable)
        summary = f"Pending with {names} under '{strategy}' strategy."
    else:
        summary = f"No actionable 'Current' recipient identified (overall status: {overall_status})."

    return WorkflowEvaluation(
        overall_status=overall_status,
        strategy=strategy,
        actionable_recipients=actionable,
        recipients=interpreted_list,
        summary_explanation=summary,
    )
