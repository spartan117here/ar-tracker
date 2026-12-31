"""Reconciliation runner and dead-letter retry service."""

import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import ARSyncDeadLetter, ARSyncLog
from app.integrations.google_sheets.client import GoogleSheetsClient
from app.sync.normalizer import normalize_sheet_row
from app.sync.processor import check_cutoff_eligibility, process_sheet_rows, upsert_normalized_record

logger = logging.getLogger(__name__)


def run_reconciliation(db: Session, *, dry_run: bool = False) -> dict:
    """Pull rows from Google Sheets (if configured) and reconcile idempotently with rolling cutoff."""
    client = GoogleSheetsClient()
    if not client.is_configured:
        return {
            "status": "skipped",
            "reason": "Google Sheets credentials/spreadsheet ID are not configured yet.",
            "dry_run": dry_run,
        }

    rows = client.fetch_all_rows()
    summary = process_sheet_rows(
        db,
        rows,
        sync_type="reconciliation",
        source_sheet_identifier=client.spreadsheet_id,
        dry_run=dry_run,
    )
    return {
        "status": "completed_with_errors" if summary.error_count else "completed",
        "sync_id": summary.sync_id,
        "dry_run": summary.dry_run,
        "cutoff_date": summary.cutoff_date,
        "rows_scanned": summary.rows_scanned,
        "rows_eligible": summary.rows_eligible,
        "rows_excluded_historical": summary.rows_excluded_historical,
        "rows_missing_or_invalid_date": summary.rows_missing_or_invalid_date,
        "duplicate_keys_in_batch": summary.duplicate_keys_in_batch,
        "rows_inserted": summary.rows_inserted,
        "rows_updated": summary.rows_updated,
        "rows_unchanged": summary.rows_unchanged,
        "error_count": summary.error_count,
        "warnings_count": len(summary.warnings),
    }


def retry_dead_letters(db: Session, *, limit: int = 50) -> dict:
    """Retry pending dead-letter records using bounded exponential backoff and rolling cutoff."""
    settings = get_settings()
    cutoff_utc = settings.sync_min_submitted_at_utc
    now = datetime.now(timezone.utc)
    sync_log = ARSyncLog(sync_type="dead_letter_retry", status="running", started_at=now)
    db.add(sync_log)
    db.commit()

    candidates = (
        db.execute(
            select(ARSyncDeadLetter)
            .where(ARSyncDeadLetter.status == "pending_retry")
            .order_by(ARSyncDeadLetter.next_retry_at.asc().nulls_first())
            .limit(limit)
        )
        .scalars()
        .all()
    )

    resolved = 0
    skipped_cutoff = 0
    failed = 0
    exhausted = 0

    for item in candidates:
        item.last_attempted_at = now
        try:
            norm = normalize_sheet_row(item.payload)
            eligible, _ = check_cutoff_eligibility(norm.record.get("submitted_at"), cutoff_utc)
            if not eligible:
                item.status = "skipped_cutoff"
                item.resolved_at = now
                skipped_cutoff += 1
                db.commit()
                continue
            upsert_normalized_record(db, norm.record, change_origin="dead_letter_retry")
            item.status = "resolved"
            item.resolved_at = now
            resolved += 1
            db.commit()
        except Exception as exc:
            db.rollback()
            item.retry_count += 1
            item.error_message = str(exc)
            item.error_type = type(exc).__name__
            if item.retry_count >= item.max_retries:
                item.status = "exhausted"
                item.next_retry_at = None
                exhausted += 1
            else:
                backoff_seconds = settings.SYNC_RETRY_BASE_SECONDS * (2 ** (item.retry_count - 1))
                item.next_retry_at = now + timedelta(seconds=min(backoff_seconds, 3600))
            failed += 1
            db.add(item)
            db.commit()

    sync_log.completed_at = datetime.now(timezone.utc)
    sync_log.rows_scanned = len(candidates)
    sync_log.rows_updated = resolved
    sync_log.error_count = failed
    sync_log.status = "completed_with_errors" if failed else "completed"
    db.commit()

    return {
        "sync_id": str(sync_log.id),
        "scanned": len(candidates),
        "resolved": resolved,
        "skipped_cutoff": skipped_cutoff,
        "failed": failed,
        "exhausted": exhausted,
    }
