"""Timezone-aware datetime parsing and duration utilities."""

from datetime import datetime, timedelta, timezone, tzinfo
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

try:
    ASIA_KOLKATA: tzinfo = ZoneInfo("Asia/Kolkata")
except ZoneInfoNotFoundError:
    # India Standard Time (UTC+05:30) does not observe DST
    ASIA_KOLKATA = timezone(timedelta(hours=5, minutes=30), name="IST")

# Common formats encountered in Google Sheets / Google Forms exports
_COMMON_FORMATS = (
    # ISO 8601 variants
    "%Y-%m-%dT%H:%M:%S.%fZ",
    "%Y-%m-%dT%H:%M:%SZ",
    "%Y-%m-%dT%H:%M:%S.%f%z",
    "%Y-%m-%dT%H:%M:%S%z",
    "%Y-%m-%d %H:%M:%S",
    "%Y-%m-%d %H:%M",
    # Google Sheets human-readable month-name formats (e.g. "Apr 12, 2022 7:30")
    "%b %d, %Y %H:%M:%S",
    "%b %d, %Y %H:%M",
    "%b %d, %Y %I:%M:%S %p",
    "%b %d, %Y %I:%M %p",
    "%B %d, %Y %H:%M:%S",
    "%B %d, %Y %H:%M",
    "%B %d, %Y %I:%M:%S %p",
    "%B %d, %Y %I:%M %p",
    "%b %d, %Y",
    "%B %d, %Y",
    "%d %b %Y %H:%M:%S",
    "%d %b %Y %H:%M",
    "%d %b %Y %I:%M %p",
    "%d %b %Y",
    "%d-%b-%Y %H:%M:%S",
    "%d-%b-%Y %H:%M",
    "%d-%b-%Y",
    # Numeric slash formats
    "%m/%d/%Y %H:%M:%S",
    "%m/%d/%Y %H:%M",
    "%m/%d/%Y %I:%M:%S %p",
    "%m/%d/%Y %I:%M %p",
    "%d/%m/%Y %H:%M:%S",
    "%d/%m/%Y %H:%M",
    "%d/%m/%Y %I:%M:%S %p",
    "%d/%m/%Y %I:%M %p",
    # Date-only numeric formats
    "%Y-%m-%d",
    "%m/%d/%Y",
    "%d/%m/%Y",
)


def ensure_utc(dt: datetime | None, default_tz: tzinfo = timezone.utc) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=default_tz).astimezone(timezone.utc)
    return dt.astimezone(timezone.utc)


def parse_timestamp(value: Any, default_tz: tzinfo = ASIA_KOLKATA) -> tuple[datetime | None, str | None]:
    """Safely parse a timestamp value into a timezone-aware UTC datetime.

    Naive timestamps (without explicit offset or 'Z') are interpreted in ``default_tz``
    (default: ``Asia/Kolkata``, UTC+05:30) and converted to UTC for storage.

    Returns (datetime_or_none, warning_or_none). Never silently converts invalid strings to now().
    """
    if value is None:
        return None, None
    if isinstance(value, datetime):
        return ensure_utc(value, default_tz=default_tz), None

    text = " ".join(str(value).strip().split())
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
