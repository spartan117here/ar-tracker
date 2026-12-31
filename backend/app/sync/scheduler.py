"""Background scheduler for periodic Google Sheets reconciliation and dead-letter retry."""

import logging
import threading

from apscheduler.schedulers.background import BackgroundScheduler

from app.config import get_settings
from app.db.session import SessionLocal
from app.sync.reconciliation import retry_dead_letters, run_reconciliation

logger = logging.getLogger(__name__)

_scheduler: BackgroundScheduler | None = None
_job_lock = threading.Lock()


def _reconciliation_job() -> None:
    if not _job_lock.acquire(blocking=False):
        logger.info("Skipping scheduled reconciliation; previous run still active")
        return
    db = SessionLocal()
    try:
        result = run_reconciliation(db)
        logger.info("Scheduled reconciliation finished", extra={"event": result.get("status")})
        retry_res = retry_dead_letters(db, limit=25)
        if retry_res.get("scanned"):
            logger.info(
                "Scheduled dead-letter retry finished",
                extra={"event": f"resolved={retry_res.get('resolved')},failed={retry_res.get('failed')}"},
            )
    except Exception:
        logger.exception("Scheduled reconciliation failed")
    finally:
        db.close()
        _job_lock.release()


def start_scheduler() -> None:
    global _scheduler
    settings = get_settings()
    if not settings.RECONCILIATION_ENABLED:
        logger.info("Reconciliation scheduler disabled (RECONCILIATION_ENABLED=false)")
        return
    if _scheduler is not None:
        return
    _scheduler = BackgroundScheduler()
    _scheduler.add_job(
        _reconciliation_job,
        "interval",
        minutes=settings.RECONCILIATION_INTERVAL_MINUTES,
        id="ar_reconciliation",
        max_instances=1,
        coalesce=True,
        replace_existing=True,
    )
    _scheduler.start()
    logger.info(
        "Reconciliation scheduler started",
        extra={"event": f"interval={settings.RECONCILIATION_INTERVAL_MINUTES}m"},
    )


def stop_scheduler() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
