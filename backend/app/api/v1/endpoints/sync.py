from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_sync_admin
from app.config import get_settings
from app.db.models import ARSyncDeadLetter, ARSyncLog, UserAccount
from app.db.session import get_db
from app.integrations.apps_script.webhook import is_authorized_webhook
from app.integrations.google_sheets.client import GoogleSheetsError
from app.schemas.common import DeadLetterItem, SyncLogItem, SyncStatusResponse, WebhookPayload
from app.sync.processor import process_sheet_rows
from app.sync.reconciliation import retry_dead_letters, run_reconciliation

router = APIRouter(tags=["Synchronization & Webhooks"])


def _to_log_item(log: ARSyncLog | None) -> SyncLogItem | None:
    if log is None:
        return None
    return SyncLogItem(
        id=log.id,
        sync_type=log.sync_type,
        status=log.status,
        started_at=log.started_at,
        completed_at=log.completed_at,
        rows_scanned=log.rows_scanned,
        rows_inserted=log.rows_inserted,
        rows_updated=log.rows_updated,
        rows_unchanged=log.rows_unchanged,
        error_count=log.error_count,
        failure_details=log.failure_details,
    )


@router.get("/sync/status", response_model=SyncStatusResponse)
def get_sync_status(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> SyncStatusResponse:
    settings = get_settings()
    latest = db.execute(select(ARSyncLog).order_by(ARSyncLog.started_at.desc()).limit(1)).scalar_one_or_none()
    last_ok = db.execute(
        select(ARSyncLog)
        .where(ARSyncLog.status == "completed")
        .order_by(ARSyncLog.completed_at.desc().nulls_last())
        .limit(1)
    ).scalar_one_or_none()
    dl_pending = db.execute(
        select(func.count(ARSyncDeadLetter.id)).where(ARSyncDeadLetter.status == "pending_retry")
    ).scalar_one()
    dl_exhausted = db.execute(
        select(func.count(ARSyncDeadLetter.id)).where(ARSyncDeadLetter.status == "exhausted")
    ).scalar_one()

    return SyncStatusResponse(
        last_successful_sync=_to_log_item(last_ok),
        latest_sync=_to_log_item(latest),
        dead_letter_pending_count=dl_pending,
        dead_letter_exhausted_count=dl_exhausted,
        google_sheets_configured=settings.is_google_sheets_configured,
        webhook_enabled=settings.is_webhook_ready,
        reconciliation_enabled=settings.RECONCILIATION_ENABLED,
        reconciliation_interval_minutes=settings.RECONCILIATION_INTERVAL_MINUTES,
    )


@router.get("/sync/logs", response_model=list[SyncLogItem])
def list_sync_logs(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
    limit: int = Query(50, ge=1, le=200),
) -> list[SyncLogItem]:
    rows = db.execute(select(ARSyncLog).order_by(ARSyncLog.started_at.desc()).limit(limit)).scalars().all()
    return [_to_log_item(r) for r in rows if r is not None]


@router.get("/sync/dead-letters", response_model=list[DeadLetterItem])
def list_dead_letters(
    db: Annotated[Session, Depends(get_db)],
    admin_user: Annotated[UserAccount, Depends(require_sync_admin)],
    status_filter: str | None = Query(None, alias="status"),
    limit: int = Query(50, ge=1, le=200),
) -> list[DeadLetterItem]:
    query = select(ARSyncDeadLetter).order_by(ARSyncDeadLetter.created_at.desc())
    if status_filter:
        query = query.where(ARSyncDeadLetter.status == status_filter)
    rows = db.execute(query.limit(limit)).scalars().all()
    return [
        DeadLetterItem(
            id=row.id,
            source=row.source,
            source_response_id=row.source_response_id,
            request_number=row.request_number,
            error_type=row.error_type,
            error_message=row.error_message,
            retry_count=row.retry_count,
            max_retries=row.max_retries,
            status=row.status,
            next_retry_at=row.next_retry_at,
            last_attempted_at=row.last_attempted_at,
            resolved_at=row.resolved_at,
            created_at=row.created_at,
        )
        for row in rows
    ]


@router.post("/sync/reconcile")
def trigger_reconciliation(
    db: Annotated[Session, Depends(get_db)],
    admin_user: Annotated[UserAccount, Depends(require_sync_admin)],
    dry_run: bool = Query(False),
) -> dict:
    try:
        return run_reconciliation(db, dry_run=dry_run)
    except GoogleSheetsError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message},
        )


@router.post("/sync/retry-failed")
def trigger_dead_letter_retry(
    db: Annotated[Session, Depends(get_db)],
    admin_user: Annotated[UserAccount, Depends(require_sync_admin)],
    limit: int = Query(50, ge=1, le=200),
) -> dict:
    return retry_dead_letters(db, limit=limit)


@router.post("/webhooks/google-sheets")
async def google_sheets_webhook(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    x_webhook_secret: Annotated[str | None, Header(alias="X-Webhook-Secret")] = None,
    x_webhook_signature: Annotated[str | None, Header(alias="X-Webhook-Signature")] = None,
) -> dict:
    settings = get_settings()
    if not settings.WEBHOOK_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "webhook_disabled",
                "message": "Google Sheets webhook ingestion is disabled until configured.",
            },
        )

    raw_body = await request.body()
    if not is_authorized_webhook(
        raw_body=raw_body,
        secret_header=x_webhook_secret,
        signature_header=x_webhook_signature,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "invalid_webhook_auth", "message": "Invalid webhook authentication"},
        )

    data = WebhookPayload.model_validate_json(raw_body)
    rows_to_process = []
    if data.rows:
        rows_to_process.extend(data.rows)
    elif data.row:
        rows_to_process.append(data.row)

    if not rows_to_process:
        return {"status": "ignored", "reason": "No row payload supplied"}

    summary = process_sheet_rows(
        db,
        rows_to_process,
        sync_type="webhook",
        source_sheet_identifier=data.spreadsheet_id or settings.GOOGLE_SHEETS_SPREADSHEET_ID,
        dry_run=False,
    )
    return {
        "status": "accepted",
        "sync_id": summary.sync_id,
        "cutoff_date": summary.cutoff_date,
        "rows_scanned": summary.rows_scanned,
        "rows_eligible": summary.rows_eligible,
        "rows_excluded_historical": summary.rows_excluded_historical,
        "rows_missing_or_invalid_date": summary.rows_missing_or_invalid_date,
        "rows_inserted": summary.rows_inserted,
        "rows_updated": summary.rows_updated,
        "rows_unchanged": summary.rows_unchanged,
        "error_count": summary.error_count,
    }
