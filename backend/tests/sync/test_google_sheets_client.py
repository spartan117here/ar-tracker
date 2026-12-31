import json
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from app.integrations.google_sheets.client import (
    GoogleSheetsError,
    _map_http_error,
    format_worksheet_range,
    parse_service_account_info,
)
from app.sync.processor import process_sheet_rows
from tests.fixtures.sample_rows import make_sheet_row


def _valid_sa_dict(**overrides) -> dict:
    base = {
        "type": "service_account",
        "project_id": "test-project",
        "client_email": "reader@test-project.iam.gserviceaccount.com",
        "private_key": "-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n",
        "token_uri": "https://oauth2.googleapis.com/token",
    }
    base.update(overrides)
    return base


def test_parse_valid_service_account_json_and_unescape_newlines():
    raw = "  " + json.dumps(_valid_sa_dict()) + "  "
    info = parse_service_account_info(raw)
    assert info["type"] == "service_account"
    assert info["client_email"] == "reader@test-project.iam.gserviceaccount.com"
    assert "\\n" not in info["private_key"]
    assert "\n" in info["private_key"]


def test_parse_service_account_json_strips_matching_outer_quotes():
    raw = "'" + json.dumps(_valid_sa_dict()) + "'"
    info = parse_service_account_info(raw)
    assert info["token_uri"] == "https://oauth2.googleapis.com/token"


@pytest.mark.parametrize("bad_raw", ["", "   ", "{not-json", '["not-an-object"]'])
def test_parse_invalid_service_account_json_is_secret_free(bad_raw: str):
    with pytest.raises(GoogleSheetsError) as exc_info:
        parse_service_account_info(bad_raw)
    assert exc_info.value.code == "invalid_service_account_json"
    assert "PRIVATE KEY" not in exc_info.value.message


def test_parse_service_account_json_missing_required_fields():
    incomplete = _valid_sa_dict(private_key="", client_email="")
    with pytest.raises(GoogleSheetsError) as exc_info:
        parse_service_account_info(json.dumps(incomplete))
    assert exc_info.value.code == "invalid_service_account_json"
    assert "client_email" in exc_info.value.message
    assert "private_key" in exc_info.value.message


def test_format_worksheet_range_handles_spaces_brackets_and_apostrophes():
    assert (
        format_worksheet_range("Detailed Approval Records [Form:BZc]")
        == "'Detailed Approval Records [Form:BZc]'"
    )
    assert format_worksheet_range("AGM's Approval Sheet") == "'AGM''s Approval Sheet'"
    with pytest.raises(GoogleSheetsError) as exc_info:
        format_worksheet_range("   ")
    assert exc_info.value.code == "worksheet_range_error"


@pytest.mark.parametrize(
    ("status_code", "expected_code"),
    [
        (400, "worksheet_range_error"),
        (403, "sheets_permission_denied"),
        (404, "spreadsheet_not_found"),
        (500, "sheets_api_error"),
    ],
)
def test_map_http_error_distinguishes_statuses_without_leaking_body(status_code: int, expected_code: str):
    fake_http_exc = SimpleNamespace(resp=SimpleNamespace(status=status_code))
    mapped = _map_http_error(fake_http_exc)
    assert isinstance(mapped, GoogleSheetsError)
    assert mapped.code == expected_code
    assert str(status_code) in mapped.message or expected_code == "sheets_api_error"


def test_dry_run_never_writes_to_database():
    mock_db = MagicMock()
    rows = [make_sheet_row()]  # Submitted 2026-12-01T09:55:00Z -> eligible under 2026-12-01 IST cutoff
    summary = process_sheet_rows(mock_db, rows, sync_type="reconciliation", dry_run=True)

    assert summary.dry_run is True
    assert summary.rows_scanned == 1
    assert summary.rows_eligible == 1
    assert summary.rows_excluded_historical == 0
    assert summary.rows_inserted == 1
    assert summary.rows_updated == 0
    assert summary.rows_unchanged == 0
    assert summary.error_count == 0
    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()
    mock_db.delete.assert_not_called()
