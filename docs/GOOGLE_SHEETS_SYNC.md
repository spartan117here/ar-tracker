# Google Sheets Synchronization — PSM AR Tracker

The source Google Sheet remains the authoritative system of record. This backend never writes to or modifies the Sheet, Google Form, or existing Gmail automation.

## Pipeline Overview

```text
Google Form -> Google Sheets -> Google Apps Script -> POST /api/v1/webhooks/google-sheets
                                                         |
                                                         v
                                               Secret/HMAC Verification
                                                         |
                                                         v
                                            Dynamic Header Normalization
                                                         |
                                                         v
                                            Content-Hash Deduplication
                                                         |
                                                         v
                                            Idempotent PostgreSQL Upsert
                                                         |
                                                         v
                                       Revision Lineage + Activity Audit Log
```

## Components
- **Normalizer (`backend/app/sync/normalizer.py`)**: Dynamically maps headers (`Recipient 1..10+`), parses `Participant Ids` and `Settings` JSON safely, tolerates blank slots and malformed JSON with warnings, and preserves raw payloads in JSONB.
- **Deduplication (`backend/app/sync/deduplication.py`)**: SHA-256 content hash over normalized fields so duplicate webhook deliveries are no-ops.
- **Processor (`backend/app/sync/processor.py`)**: Supports `dry_run=True`, logs counts to `ar_sync_logs`, preserves `ar_revision_history` and `ar_activity_history`, and sends failures to `ar_sync_dead_letters`.
- **Reconciliation (`backend/app/sync/reconciliation.py`)**: Periodic read-only pull from Google Sheets API (default interval: 10 min when enabled) and dead-letter retry with bounded exponential backoff.
- **Scheduler (`backend/app/sync/scheduler.py`)**: Disabled by default (`RECONCILIATION_ENABLED=false`) until real credentials are provided.
- **Gmail (`backend/app/integrations/gmail/notifier.py`)**: Read-only interface stub preserving existing Gmail notifications without duplicates.
