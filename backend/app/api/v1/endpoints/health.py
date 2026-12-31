from fastapi import APIRouter

from app.config import get_settings
from app.db.session import check_database_health
from app.schemas.common import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    settings = get_settings()
    db_ok, db_err = check_database_health()
    return HealthResponse(
        status="ok" if db_ok else "degraded",
        app=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        database_connected=db_ok,
        database_error=db_err,
        google_sheets_configured=settings.is_google_sheets_configured,
        webhook_enabled=settings.is_webhook_ready,
        workflow_strategy=settings.WORKFLOW_STRATEGY,
    )
