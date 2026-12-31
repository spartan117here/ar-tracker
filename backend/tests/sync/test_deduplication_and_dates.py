from datetime import datetime, timezone

from app.sync.deduplication import compute_content_hash
from app.sync.normalizer import normalize_sheet_row
from app.utils.datetime_utils import compute_duration_days, compute_duration_hours, parse_timestamp
from tests.fixtures.sample_rows import make_sheet_row


def test_content_hash_idempotent_and_detects_changes():
    row_a = normalize_sheet_row(make_sheet_row()).record
    row_b = normalize_sheet_row(make_sheet_row()).record
    assert compute_content_hash(row_a) == compute_content_hash(row_b)

    changed = make_sheet_row()
    changed["Recipient 2 Comment"] = "Recommended with note"
    row_c = normalize_sheet_row(changed).record
    assert compute_content_hash(row_a) != compute_content_hash(row_c)


def test_parse_timestamp_and_future_duration_safety():
    dt, warn = parse_timestamp("2026-12-01 10:30:00")
    assert warn is None
    assert dt is not None and dt.tzinfo == timezone.utc

    now = datetime(2026, 12, 5, 10, 30, 0, tzinfo=timezone.utc)
    assert compute_duration_hours(dt, None, now=now) == 96.0
    assert compute_duration_days(dt, None, now=now) == 4.0

    future = datetime(2026, 12, 9, 10, 30, 0, tzinfo=timezone.utc)
    assert compute_duration_hours(future, None, now=now) is None
