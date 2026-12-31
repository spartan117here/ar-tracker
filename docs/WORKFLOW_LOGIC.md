# Workflow & Pending Logic — PSM AR Tracker

Implemented in `backend/app/services/workflow_service.py`.

## Workflow States
- `pending_action`: Actionable recipient under the active strategy.
- `awaiting_turn`: Recipient not yet actionable (either awaiting an earlier order or not marked `Current`).
- `responded`: Recipient has completed their action.
- `completed`: Overall AR status is completed/approved/closed.
- `cancelled`: Overall AR status is cancelled/rejected.

## Configurable Strategies (`WORKFLOW_STRATEGY`)
1. **`conservative` (default)**: Surfaces all unresolved recipients whose source status is `Current` without falsely assuming strict sequential blocking. Recommended until real source records are verified.
2. **`sequential`**: Marks only the lowest-order unresolved `Current` recipient as `pending_action`; higher-order `Current` recipients are marked `awaiting_turn`.
3. **`parallel_by_order`**: Marks all unresolved `Current` recipients sharing the minimum unresolved `Order` as `pending_action` simultaneously.

## Pending Duration Rules
- Computed from the recipient's `issue_date` (never blindly from the AR submission timestamp).
- Returns `null` when `issue_date` is missing or in the future.
- Cancelled and completed ARs do not accrue pending duration.
- Every interpreted recipient carries a human-readable `explanation` string for the AGM.
