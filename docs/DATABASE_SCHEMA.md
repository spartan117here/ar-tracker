# Database Schema — PSM AR Tracker

Normalized PostgreSQL schema managed via Alembic (`backend/migrations/versions/0001_initial_schema.py`).

## Tables

| Table | Purpose |
|---|---|
| `branches` | Configurable master table for the 11 PSM branches. |
| `branch_requestor_mappings` | Verified mapping from `requestor_email` to `branch_id` (never inferred automatically). |
| `user_roles` | Configurable roles (`administrator`, `agm`, `manager`) with permission flags. |
| `user_accounts` | Authenticated user accounts using Argon2 password hashes. |
| `ar_requests` | Request-level record per `(response_id, revision_number)` with `raw_source_payload` JSONB and `content_hash`. |
| `ar_recipients` | Normalized per-recipient row (`recipient_slot`, `participant_id`, `recipient_email`, `recipient_order`, `role`, `recipient_status`, `issue_date`, `response_date`, `comment`, `private_message`, `raw_settings` JSONB). |
| `ar_revision_history` | Explicit revision lineage linking `ar_request_id` to `previous_ar_request_id`. |
| `ar_activity_history` | Field-level audit log recorded during synchronization. |
| `ar_sync_logs` | Execution history for historical imports, webhooks, reconciliations, and retries. |
| `ar_sync_dead_letters` | Failed sync/webhook payloads supporting bounded exponential backoff retry. |

## Uniqueness & Indexing Strategy
- `ar_requests`: `UNIQUE (response_id, revision_number)` prevents duplicate imports while preserving revisions.
- `ar_recipients`: `UNIQUE (ar_request_id, recipient_slot)` prevents duplicate recipient rows per request revision.
- Indexes on `request_number`, `overall_status`, `requestor_email`, `submitted_at`, `branch_id`, `recipient_email`, `recipient_status`, `recipient_order`, and `role`.
