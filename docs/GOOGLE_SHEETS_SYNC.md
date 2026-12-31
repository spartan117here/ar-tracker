# Google Sheets Synchronization — PSM AR Tracker

The source Google Sheet (`Detailed Approval Records [Form:BZc]`) remains the authoritative system of record. This backend never writes to or modifies the Sheet, Google Form, or existing Gmail automation.

## Live Sync Options

### 1. Preferred: Google Apps Script Webhook (Real-Time)
- Script file: `scripts/google_apps_script/ar_tracker_webhook.gs`
- Install inside the source Sheet: **Extensions → Apps Script**
- Configure **Script Properties**:
  - `WEBHOOK_URL`: `https://<backend-domain>/api/v1/webhooks/google-sheets`
  - `WEBHOOK_SECRET`: matches Railway `GOOGLE_SHEETS_WEBHOOK_SECRET`
  - `WORKSHEET_NAME`: `Detailed Approval Records [Form:BZc]`
- Add installable triggers:
  - `onFormSubmitRow` → From spreadsheet → **On form submit**
  - `onSheetEditRow` → From spreadsheet → **On edit**
- Security: HMAC-SHA256 signature (`X-Webhook-Signature: sha256=...`) verified with constant-time `hmac.compare_digest`.
- Enable on Railway **only after testing delivery**: `WEBHOOK_ENABLED=true`.

### 2. Fallback / Safety Net: Scheduled Reconciliation Polling
- Implemented in `backend/app/sync/scheduler.py` (`APScheduler` with `threading.Lock`, `max_instances=1`, `coalesce=True`).
- Runs periodic read-only reconciliation + dead-letter retry (`limit=25`).
- Configurable interval: `RECONCILIATION_INTERVAL_MINUTES` (default: `10`).
- Enable on Railway **only after the initial historical import is verified**: `RECONCILIATION_ENABLED=true`.

## Date & Timezone Handling
- Naive Google Sheets dates (e.g., `Apr 12, 2022 7:30`) are parsed as `Asia/Kolkata` (`UTC+05:30`) and stored in UTC.
- Explicit offsets (`Z`, `+05:30`) are preserved.
