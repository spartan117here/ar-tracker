from datetime import datetime, timezone
from unittest.mock import MagicMock

from app.config import Settings
from app.sync.processor import check_cutoff_eligibility, process_sheet_rows
from tests.fixtures.sample_rows import make_sheet_row


def test_cutoff_boundary_asia_kolkata():
    # 2026-12-01 00:00:00 IST == 2026-11-30 18:30:00 UTC
    cfg = Settings(SYNC_MIN_SUBMITTED_DATE="2026-12-01")
    cutoff = cfg.sync_min_submitted_at_utc
    assert cutoff == datetime(2026, 11, 30, 18, 30, 0, tzinfo=timezone.utc)

    # 1 second before midnight IST -> excluded
    ok, reason = check_cutoff_eligibility(datetime(2026, 11, 30, 18, 29, 59, tzinfo=timezone.utc), cutoff)
    assert ok is False and reason == "before_cutoff"

    # Exactly midnight IST -> included
    ok, reason = check_cutoff_eligibility(datetime(2026, 11, 30, 18, 30, 0, tzinfo=timezone.utc), cutoff)
    assert ok is True and reason is None

    # Future months (Jan 2027, Feb 2027) -> included
    assert check_cutoff_eligibility(datetime(2027, 1, 15, 5, 0, 0, tzinfo=timezone.utc), cutoff) == (True, None)
    assert check_cutoff_eligibility(datetime(2027, 2, 20, 5, 0, 0, tzinfo=timezone.utc), cutoff) == (True, None)

    # Missing date -> never silently included
    assert check_cutoff_eligibility(None, cutoff) == (False, "missing_or_invalid_date")


def test_dry_run_filters_historical_invalid_and_counts_duplicates():
    old_row = make_sheet_row(response_id="OLD-1", request_number="AR-OLD")
    old_row["Timestamp"] = "Nov 30, 2026 23:59"

    dec_row = make_sheet_row(response_id="DEC-1", request_number="AR-DEC")
    dec_row["Timestamp"] = "Dec 1, 2026 0:00"

    jan_row = make_sheet_row(response_id="JAN-1", request_number="AR-JAN")
    jan_row["Timestamp"] = "Jan 5, 2027 10:15"

    dup_same = make_sheet_row(response_id="DEC-1", request_number="AR-DEC")
    dup_same["Timestamp"] = "Dec 1, 2026 0:00"

    missing_ts = make_sheet_row(response_id="MISS-1", request_number="AR-MISS")
    missing_ts["Timestamp"] = ""

    invalid_ts = make_sheet_row(response_id="BAD-1", request_number="AR-BAD")
    invalid_ts["Timestamp"] = "not-a-valid-date"

    mock_db = MagicMock()
    cutoff = datetime(2026, 11, 30, 18, 30, 0, tzinfo=timezone.utc)
    summary = process_sheet_rows(
        mock_db,
        [old_row, dec_row, jan_row, dup_same, missing_ts, invalid_ts],
        sync_type="reconciliation",
        dry_run=True,
        min_submitted_at_utc=cutoff,
    )

    assert summary.rows_scanned == 6
    assert summary.rows_excluded_historical == 1
    assert summary.rows_missing_or_invalid_date == 2
    assert summary.rows_eligible == 3
    assert summary.duplicate_keys_in_batch == 1
    assert summary.rows_inserted == 2
    assert summary.rows_unchanged == 1
    assert summary.rows_updated == 0
    assert summary.error_count == 0
    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()
    mock_db.delete.assert_not_called()
