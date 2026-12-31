import hashlib
import hmac

from app.config import normalize_database_url
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
    verify_webhook_secret,
    verify_webhook_signature,
)


def test_railway_database_url_normalization():
    assert (
        normalize_database_url("postgres://u:p@host:5432/db")
        == "postgresql+psycopg://u:p@host:5432/db"
    )
    assert (
        normalize_database_url("postgresql://u:p@host:5432/db")
        == "postgresql+psycopg://u:p@host:5432/db"
    )
    assert (
        normalize_database_url("postgresql+psycopg://u:p@host:5432/db")
        == "postgresql+psycopg://u:p@host:5432/db"
    )


def test_password_hashing_and_jwt_roundtrip():
    hashed = hash_password("StrongP@ssword123!")
    assert verify_password("StrongP@ssword123!", hashed) is True
    assert verify_password("WrongPassword", hashed) is False

    token = create_access_token(subject="user-uuid-1", role="agm")
    payload = decode_access_token(token)
    assert payload["sub"] == "user-uuid-1"
    assert payload["role"] == "agm"


def test_webhook_auth_helpers():
    assert verify_webhook_secret("my-secret", "my-secret") is True
    assert verify_webhook_secret("wrong", "my-secret") is False

    body = b'{"event_id":"1"}'
    sig = "sha256=" + hmac.new(b"my-secret", body, hashlib.sha256).hexdigest()
    assert verify_webhook_signature(body, sig, "my-secret") is True
    assert verify_webhook_signature(body, "sha256=invalid", "my-secret") is False


def test_login_and_change_password_schemas():
    from app.schemas.common import ChangePasswordRequest, LoginRequest

    req = LoginRequest(username="psm_ar_tracker", password="initial_password")
    assert req.username == "psm_ar_tracker"

    cp = ChangePasswordRequest(current_password="old", new_password="NewStrongPassword1!")
    assert len(cp.new_password) >= 8


def test_production_requires_non_localhost_database_url():
    import pytest
    from app.config import Settings

    with pytest.raises(ValueError, match="DATABASE_URL"):
        Settings(ENVIRONMENT="production", DATABASE_URL="postgresql://u:p@localhost:5432/db")

    with pytest.raises(ValueError, match="DATABASE_URL"):
        Settings(ENVIRONMENT="production", DATABASE_URL="")

    valid = Settings(ENVIRONMENT="production", DATABASE_URL="postgres://u:p@postgres.railway.internal:5432/railway")
    assert valid.DATABASE_URL == "postgresql+psycopg://u:p@postgres.railway.internal:5432/railway"
