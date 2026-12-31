"""Google Apps Script webhook verification helpers."""

from app.config import get_settings
from app.core.security import verify_webhook_secret, verify_webhook_signature


def is_authorized_webhook(
    *,
    raw_body: bytes,
    secret_header: str | None,
    signature_header: str | None,
) -> bool:
    """Authorize incoming Apps Script webhook via shared secret or HMAC-SHA256 signature."""
    settings = get_settings()
    if not settings.GOOGLE_SHEETS_WEBHOOK_SECRET:
        return False
    if signature_header:
        return verify_webhook_signature(
            raw_body, signature_header, settings.GOOGLE_SHEETS_WEBHOOK_SECRET
        )
    return verify_webhook_secret(secret_header, settings.GOOGLE_SHEETS_WEBHOOK_SECRET)
