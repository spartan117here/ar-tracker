"""Dynamic normalizer for wide Google Sheet AR records (1..10+ recipients)."""

import json
import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from app.utils.datetime_utils import ASIA_KOLKATA, parse_timestamp

_RECIPIENT_HEADER_RE = re.compile(
    r"^recipient\s+(\d+)(?:\s+(status|issue\s*date|response\s*date|comment|settings))?$",
    re.IGNORECASE,
)


def _clean_str(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text if text else None


def _clean_int(value: Any) -> int | None:
    text = _clean_str(value)
    if text is None:
        return None
    try:
        return int(float(text))
    except (TypeError, ValueError):
        return None


def _safe_json_loads(value: Any, label: str, warnings: list[str]) -> dict[str, Any] | list[Any] | None:
    if value is None:
        return None
    if isinstance(value, (dict, list)):
        return value
    text = str(value).strip()
    if not text:
        return None
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        warnings.append(f"Malformed JSON in {label}: {exc.msg}")
        return None


def _extract_participant_ids(
    raw_value: Any, warnings: list[str]
) -> tuple[str | None, dict[int, tuple[str | None, str | None]]]:
    """Parse Participant Ids JSON.

    Expected format:
    {
      "Requestor": {"email@example.com": "d6b2bb"},
      "Recipients": [{"r1@example.com": "58e106"}, ...]
    }
    """
    parsed = _safe_json_loads(raw_value, "Participant Ids", warnings)
    if not isinstance(parsed, dict):
        return None, {}

    requestor_pid: str | None = None
    req_block = parsed.get("Requestor")
    if isinstance(req_block, dict) and req_block:
        first_val = next(iter(req_block.values()))
        requestor_pid = _clean_str(first_val)

    recipient_map: dict[int, tuple[str | None, str | None]] = {}
    rec_list = parsed.get("Recipients")
    if isinstance(rec_list, list):
        for idx, entry in enumerate(rec_list, start=1):
            if isinstance(entry, dict) and entry:
                email_key, pid_val = next(iter(entry.items()))
                recipient_map[idx] = (_clean_str(email_key), _clean_str(pid_val))

    return requestor_pid, recipient_map


def _parse_recipient_settings(
    raw_value: Any, slot: int, warnings: list[str]
) -> tuple[int | None, str | None, str | None, dict[str, Any] | None]:
    parsed = _safe_json_loads(raw_value, f"Recipient {slot} Settings", warnings)
    if not isinstance(parsed, dict):
        return None, None, None, None

    order = _clean_int(parsed.get("Order"))
    role = _clean_str(parsed.get("Role"))
    private_message = _clean_str(parsed.get("Private Message"))
    return order, role, private_message, parsed


def _get_field(row: dict[str, Any], *aliases: str) -> Any:
    lower_map = {str(k).strip().lower(): v for k, v in row.items()}
    for alias in aliases:
        key = alias.strip().lower()
        if key in lower_map:
            return lower_map[key]
    return None


@dataclass
class NormalizationResult:
    record: dict[str, Any]
    warnings: list[str] = field(default_factory=list)


def normalize_sheet_row(
    row: dict[str, Any],
    *,
    source_row_number: int | None = None,
    source_sheet_identifier: str | None = None,
) -> NormalizationResult:
    """Normalize a single Google Sheet row (keyed by column header) into relational form.

    Preserves original values, handles 1..10+ recipients dynamically, tolerates missing
    or malformed optional fields, and never fabricates missing data.
    """
    warnings: list[str] = []

    response_id = _clean_str(_get_field(row, "Response Id", "Response ID", "response_id"))
    request_number = _clean_str(_get_field(row, "Request #", "Request Number", "request_number"))
    revision_raw = _get_field(row, "Revision #", "Revision", "revision_number")
    revision_number = _clean_int(revision_raw)
    if revision_number is None:
        revision_number = 0
        if _clean_str(revision_raw) is not None:
            warnings.append(f"Invalid Revision # value: {revision_raw!r}; defaulting to 0")

    overall_status = _clean_str(_get_field(row, "Overall Status", "overall_status")) or "Unknown"
    requestor_email = _clean_str(_get_field(row, "Requestor", "Requestor Email", "requestor_email")) or ""
    edit_response_url = _clean_str(_get_field(row, "Edit Response Url", "Edit Response URL", "edit_response_url"))
    total_recipients = _clean_int(_get_field(row, "Total Recipients", "total_recipients"))

    submitted_raw = _get_field(row, "Timestamp", "Submitted At", "submitted_at")
    submitted_at, ts_warn = parse_timestamp(submitted_raw, default_tz=ASIA_KOLKATA)
    if ts_warn:
        warnings.append(f"Timestamp: {ts_warn}")

    if not response_id:
        raise ValueError("Missing required 'Response Id' column value")
    if not request_number:
        raise ValueError(f"Missing required 'Request #' column value for Response Id {response_id}")

    requestor_pid, participant_map = _extract_participant_ids(
        _get_field(row, "Participant Ids", "Participant IDs", "participant_ids"),
        warnings,
    )

    # Group dynamic Recipient N columns
    slots: dict[int, dict[str, Any]] = {}
    for header, value in row.items():
        match = _RECIPIENT_HEADER_RE.match(str(header).strip())
        if not match:
            continue
        slot_num = int(match.group(1))
        attr = (match.group(2) or "email").lower().replace(" ", "_")
        slots.setdefault(slot_num, {})[attr] = value

    # Build normalized recipients
    recipients: list[dict[str, Any]] = []
    for slot_num in sorted(slots.keys()):
        data = slots[slot_num]
        email = _clean_str(data.get("email"))
        if not email and slot_num in participant_map:
            email = participant_map[slot_num][0]
        if not email:
            # Skip completely blank recipient slots
            continue

        pid = participant_map.get(slot_num, (None, None))[1]
        order, role, private_message, raw_settings = _parse_recipient_settings(
            data.get("settings"), slot_num, warnings
        )

        issue_date, issue_warn = parse_timestamp(data.get("issue_date"), default_tz=ASIA_KOLKATA)
        if issue_warn:
            warnings.append(f"Recipient {slot_num} Issue Date: {issue_warn}")

        response_date, resp_warn = parse_timestamp(data.get("response_date"), default_tz=ASIA_KOLKATA)
        if resp_warn:
            warnings.append(f"Recipient {slot_num} Response Date: {resp_warn}")

        recipients.append(
            {
                "recipient_slot": slot_num,
                "participant_id": pid,
                "recipient_email": email.lower(),
                "recipient_order": order,
                "role": role,
                "recipient_status": _clean_str(data.get("status")),
                "issue_date": issue_date,
                "response_date": response_date,
                "comment": _clean_str(data.get("comment")),
                "private_message": private_message,
                "raw_settings": raw_settings,
            }
        )

    if total_recipients is not None and total_recipients != len(recipients):
        warnings.append(
            f"Total Recipients ({total_recipients}) does not match parsed recipients ({len(recipients)})"
        )

    record: dict[str, Any] = {
        "response_id": response_id,
        "request_number": request_number,
        "revision_number": revision_number,
        "overall_status": overall_status,
        "requestor_email": requestor_email.lower(),
        "requestor_participant_id": requestor_pid,
        "submitted_at": submitted_at,
        "total_recipients": total_recipients if total_recipients is not None else len(recipients),
        "edit_response_url": edit_response_url,
        "source_row_number": source_row_number,
        "source_sheet_identifier": source_sheet_identifier,
        "source_created_at": submitted_at,
        "source_updated_at": None,
        "raw_source_payload": dict(row),
        "recipients": recipients,
    }
    return NormalizationResult(record=record, warnings=warnings)
