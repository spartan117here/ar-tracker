from datetime import datetime, timezone

import pytest

from app.sync.deduplication import compute_content_hash
from app.sync.normalizer import normalize_sheet_row
from app.utils.datetime_utils import (
    ASIA_KOLKATA,
    compute_duration_days,
    compute_duration_hours,
    parse_timestamp,
)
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
    # Naive timestamp is interpreted as Asia/Kolkata (UTC+05:30): 10:30 IST = 05:00 UTC
    dt, warn = parse_timestamp("2026-12-01 10:30:00")
    assert warn is None
    assert dt == datetime(2026, 12, 1, 5, 0, 0, tzinfo=timezone.utc)
    assert dt.tzinfo == timezone.utc

    now = datetime(2026, 12, 5, 5, 0, 0, tzinfo=timezone.utc)
    assert compute_duration_hours(dt, None, now=now) == 96.0
    assert compute_duration_days(dt, None, now=now) == 4.0

    future = datetime(2026, 12, 9, 10, 30, 0, tzinfo=timezone.utc)
    assert compute_duration_hours(future, None, now=now) is None


@pytest.mark.parametrize(
    ("raw", "expected_utc"),
    [
        # Google Sheets human-readable formats interpreted as Asia/Kolkata (UTC+05:30)
        ("Apr 12, 2022 7:30", datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)),
        ("Apr 12, 2022 7:30:45", datetime(2022, 4, 12, 2, 0, 45, tzinfo=timezone.utc)),
        ("Apr 12, 2022 7:30 PM", datetime(2022, 4, 12, 14, 0, 0, tzinfo=timezone.utc)),
        ("April 12, 2022 07:30", datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)),
        ("Apr  12,  2022  7:30", datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)),
        ("12 Apr 2022 7:30", datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)),
        ("12-Apr-2022 7:30", datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)),
        ("Apr 12, 2022", datetime(2022, 4, 11, 18, 30, 0, tzinfo=timezone.utc)),
        # Existing formats preserved (naive -> IST)
        ("2022-04-12 07:30:00", datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)),
        ("04/12/2022 07:30", datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)),
        ("24/12/2022 07:30", datetime(2022, 12, 24, 2, 0, 0, tzinfo=timezone.utc)),
        # Explicit timezone offsets preserved without shifting
        ("2022-04-12T07:30:00Z", datetime(2022, 4, 12, 7, 30, 0, tzinfo=timezone.utc)),
        ("2022-04-12T07:30:00+05:30", datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)),
    ],
)
def test_parse_timestamp_sheets_formats_and_ist_conversion(raw: str, expected_utc: datetime):
    parsed, warn = parse_timestamp(raw, default_tz=ASIA_KOLKATA)
    assert warn is None
    assert parsed == expected_utc
    assert parsed is not None and parsed.tzinfo == timezone.utc


@pytest.mark.parametrize("empty_value", [None, "", "   "])
def test_parse_timestamp_empty_values(empty_value):
    parsed, warn = parse_timestamp(empty_value)
    assert parsed is None
    assert warn is None


@pytest.mark.parametrize("invalid_value", ["not-a-date", "Apr 99, 2022 7:30", "13/45/2022"])
def test_parse_timestamp_invalid_values(invalid_value: str):
    parsed, warn = parse_timestamp(invalid_value)
    assert parsed is None
    assert warn is not None and "Unparseable timestamp" in warn


def test_parse_timestamp_naive_datetime_uses_ist():
    naive = datetime(2022, 4, 12, 7, 30, 0)
    parsed, warn = parse_timestamp(naive)
    assert warn is None
    assert parsed == datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)


def test_normalizer_parses_sheets_dates_for_submitted_issue_and_response():
    row = make_sheet_row(
        recipients=[
            {
                "email": "r1@example.com",
                "pid": "p1",
                "status": "Acknowledged",
                "issue_date": "Apr 12, 2022 8:00",
                "response_date": "Apr 12, 2022 9:30 AM",
                "comment": "OK",
                "settings": '{"Order": 1, "Role": "Needs to Acknowledge"}',
            }
        ]
    )
    row["Timestamp"] = "Apr 12, 2022 7:30"
    result = normalize_sheet_row(row)

    assert result.warnings == []
    assert result.record["submitted_at"] == datetime(2022, 4, 12, 2, 0, 0, tzinfo=timezone.utc)
    rec = result.record["recipients"][0]
    assert rec["issue_date"] == datetime(2022, 4, 12, 2, 30, 0, tzinfo=timezone.utc)
    assert rec["response_date"] == datetime(2022, 4, 12, 4, 0, 0, tzinfo=timezone.utc)
