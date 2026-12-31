"""Timezone-aware datetime parsing and duration utilities."""

from datetime import datetime, timezone
from typing import Any

# Common formats encountered in Google Sheets / Google Forms exports
_COMMON_FORMATS = (
    "%Y-%m-%dT%H:%M:%S.%fZ",
    "%Y-%m-%dT%H:%M:%SZ",
    "%Y-%m-%dT%H:%M:%S.%f%z",
    "%Y-%m-%dT%H:%M:%S%z",
    "%Y-%m-%d %H:%M:%S",
    "%Y-%m-%d %H:%M",
    "%m/%d/%Y %H:%M:%S",
    "%m/%d/%Y %H:%M",
    "%d/%m/%Y %H:%M:%S",
    "%d/%m/%Y %H:%M",
    "%Y-%m-%d",
    "%m/%d/%Y",
    "%d/%m/%Y",
)


def ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def parse_timestamp(value: Any, default_tz: timezone = timezone.utc) -> tuple[datetime | None, str | None]:
    """Safely parse a timestamp value into a timezone-aware UTC datetime.

    Returns (datetime_or_none, warning_or_none). Never silently converts invalid strings to now().
    """
    if value is None:
        return None, None
    if isinstance(value, datetime):
        return ensure_utc(value), None

    text = str(value).strip()
    if not text:
        return None, None

    # ISO 8601 fast path
    try:
        iso_candidate = text[:-1] + "+00:00" if text.endswith("Z") else text
        parsed = datetime.fromisoformat(iso_candidate)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=default_tz)
        return parsed.astimezone(timezone.utc), None
    except ValueError:
        pass

    for fmt in _COMMON_FORMATS:
        try:
            parsed = datetime.strptime(text, fmt)
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=default_tz)
            return parsed.astimezone(timezone.utc), None
        except ValueError:
            continue

    return None, f"Unparseable timestamp: {text!r}"


def compute_duration_hours(
    start: datetime | None,
    end: datetime | None,
    now: datetime | None = None,
) -> float | None:
    """Compute non-negative duration in hours between start and end (or now).

    Returns None when start is missing or in the future relative to reference end time.
    """
    start_utc = ensure_utc(start)
    if start_utc is None:
        return None
    ref_utc = ensure_utc(end) if end is not None else ensure_utc(now) or datetime.now(timezone.utc)
    delta_seconds = (ref_utc - start_utc).total_seconds()
    if delta_seconds < 0:
        return None
    return round(delta_seconds / 3600.0, 2)


def compute_duration_days(
    start: datetime | None,
    end: datetime | None,
    now: datetime | None = None,
) -> float | None:
    hours = compute_duration_hours(start, end, now=now)
    if hours is None:
        return None
    return round(hours / 24.0, 2)
