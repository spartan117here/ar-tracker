from functools import lru_cache
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str) -> str:
    """Normalize Railway/Heroku-style postgres URLs to SQLAlchemy psycopg3 format."""
    if not url:
        return url
    normalized = url.strip()
    if normalized.startswith("postgres://"):
        return "postgresql+psycopg://" + normalized[len("postgres://") :]
    if normalized.startswith("postgresql://"):
        return "postgresql+psycopg://" + normalized[len("postgresql://") :]
    return normalized


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )
    #git--reabse (effect)
    # App
    APP_NAME: str = "PSM AR Tracker API"
    APP_VERSION: str = "0 .1.0"
    ENVIRONMENT: Literal["development", "staging", "production", "test"] = "development"
    LOG_LEVEL: str = "INFO"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    # Database
    DATABASE_URL: str = "postgresql+psycopg://ar_tracker:change_me_local_dev_password@localhost:5432/ar_tracker"
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_POOL_PRE_PING: bool = True
    DB_SSL_MODE: str = ""  # Optional: e.g. 'require' for public TCP proxy; leave empty for Railway private network

    # Security / JWT
    JWT_SECRET: str = "insecure-dev-secret-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Initial bootstrap administrator (env-configurable; leave password empty in git-tracked prod config)
    INITIAL_ADMIN_USERNAME: str = ""
    INITIAL_ADMIN_EMAIL: str = ""
    INITIAL_ADMIN_PASSWORD: str = ""
    INITIAL_ADMIN_FULL_NAME: str = "PSM Administrator"
    INITIAL_ADMIN_FORCE_PASSWORD_CHANGE: bool = True

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Google Sheets & Apps Script
    GOOGLE_SHEETS_SPREADSHEET_ID: str = ""
    GOOGLE_SHEETS_WORKSHEET_NAME: str = "Form Responses 1"
    GOOGLE_SERVICE_ACCOUNT_JSON: str = ""
    GOOGLE_SHEETS_WEBHOOK_SECRET: str = ""
    WEBHOOK_ENABLED: bool = False

    # Sync / Reconciliation
    RECONCILIATION_ENABLED: bool = False
    RECONCILIATION_INTERVAL_MINUTES: int = 10
    SYNC_MIN_SUBMITTED_DATE: str = "2026-12-01"  # Permanent rolling cutoff (00:00 Asia/Kolkata inclusive)
    SYNC_MAX_RETRIES: int = 5
    SYNC_RETRY_BASE_SECONDS: int = 30

    # Workflow interpretation
    WORKFLOW_STRATEGY: Literal["conservative", "sequential", "parallel_by_order"] = "conservative"

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _normalize_db_url(cls, value: str) -> str:
        return normalize_database_url(value)

    @model_validator(mode="after")
    def _validate_production_database_url(self) -> "Settings":
        if self.ENVIRONMENT == "production":
            url = (self.DATABASE_URL or "").strip()
            lower = url.lower()
            if not url or "localhost" in lower or "127.0.0.1" in lower or "change_me_local_dev_password" in lower:
                raise ValueError(
                    "DATABASE_URL must be explicitly set to a valid PostgreSQL connection string in production "
                    "(cannot be empty or fall back to localhost)."
                )
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        if not self.CORS_ORIGINS:
            return []
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def is_google_sheets_configured(self) -> bool:
        return bool(self.GOOGLE_SHEETS_SPREADSHEET_ID and self.GOOGLE_SERVICE_ACCOUNT_JSON)

    @property
    def is_webhook_ready(self) -> bool:
        return bool(self.WEBHOOK_ENABLED and self.GOOGLE_SHEETS_WEBHOOK_SECRET)

    @property
    def sync_min_submitted_at_utc(self):
        """Parse SYNC_MIN_SUBMITTED_DATE as 00:00 Asia/Kolkata converted to UTC."""
        from app.utils.datetime_utils import ASIA_KOLKATA, parse_timestamp

        raw = (self.SYNC_MIN_SUBMITTED_DATE or "").strip()
        if not raw:
            return None
        dt, warn = parse_timestamp(raw, default_tz=ASIA_KOLKATA)
        if warn or dt is None:
            raise ValueError(f"Invalid SYNC_MIN_SUBMITTED_DATE value: {raw!r}")
        return dt


@lru_cache
def get_settings() -> Settings:
    return Settings()
