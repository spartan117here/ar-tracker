"""Background scheduler for periodic Google Sheets reconciliation."""

import logging

from apscheduler.schedulers.background import BackgroundScheduler

from app.config import get_settings
from app.db.session import SessionLocal
from app.sync.reconciliation import run_reconciliation

logger = logging.getLogger(__name__)

_scheduler: BackgroundScheduler | None = None


def _reconciliation_job() -> None:
    db = SessionLocal()
    try:
        result = run_reconciliation(db)
        logger.info("Scheduled reconciliation finished", extra={"event": result.get("status")})
    except Exception:
        logger.exception("Scheduled reconciliation failed")
    finally:
        db.close()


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
