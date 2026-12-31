import json
import pytest

from app.sync.normalizer import normalize_sheet_row
from tests.fixtures.sample_rows import make_sheet_row


@pytest.mark.parametrize("count", [1, 3, 4, 10])
def test_normalizer_handles_variable_recipient_counts(count: int):
    recs = [
        {
            "email": f"user{i}@example.com",
            "pid": f"pid{i:03d}",
            "status": "Current" if i == count else "Acknowledged",
            "issue_date": "2026-12-01T10:00:00Z",
            "response_date": "" if i == count else "2026-12-01T12:00:00Z",
            "comment": "" if i == count else f"Comment {i}",
            "settings": json.dumps({"Order": i, "Role": f"Role {i}", "Private Message": f"PM {i}"}),
        }
        for i in range(1, count + 1)
    ]
    row = make_sheet_row(recipients=recs)
    result = normalize_sheet_row(row, source_row_number=2, source_sheet_identifier="test-sheet")

    assert result.record["total_recipients"] == count
    assert len(result.record["recipients"]) == count
    assert result.record["requestor_participant_id"] == "d6b2bb"
    assert result.record["recipients"][0]["participant_id"] == "pid001"
    assert result.record["recipients"][-1]["recipient_slot"] == count
    assert result.warnings == []


def test_normalizer_tolerates_malformed_json():
    recs = [
        {
            "email": "r1@example.com",
            "status": "Current",
            "issue_date": "not-a-date",
            "response_date": "",
            "comment": "",
            "settings": "{broken-json",
        }
    ]
    row = make_sheet_row(recipients=recs, participant_ids_override="{bad-json")
    result = normalize_sheet_row(row)

    assert len(result.record["recipients"]) == 1
    assert result.record["requestor_participant_id"] is None
    assert result.record["recipients"][0]["raw_settings"] is None
    assert result.record["recipients"][0]["issue_date"] is None
    assert any("Participant Ids" in w for w in result.warnings)
    assert any("Settings" in w for w in result.warnings)
    assert any("Unparseable timestamp" in w for w in result.warnings)


def test_normalizer_skips_blank_recipients_and_requires_ids():
    row = make_sheet_row(recipients=[])
    row["Recipient 1"] = "   "
    row["Recipient 2"] = "valid@example.com"
    result = normalize_sheet_row(row)
    assert len(result.record["recipients"]) == 1
    assert result.record["recipients"][0]["recipient_email"] == "valid@example.com"

    bad = make_sheet_row()
    bad["Response Id"] = ""
    with pytest.raises(ValueError, match="Response Id"):
        normalize_sheet_row(bad)


def test_normalizer_preserves_revision_number():
    row = make_sheet_row(response_id="RESP-REV", request_number="AR-999", revision=3)
    result = normalize_sheet_row(row)
    assert result.record["revision_number"] == 3
    assert result.record["request_number"] == "AR-999"
