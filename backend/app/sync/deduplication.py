"""Deterministic hashing helpers for idempotent sync and change detection."""

import hashlib
import json
from typing import Any


def compute_content_hash(normalized_record: dict[str, Any]) -> str:
    """Compute a stable SHA-256 hash of a normalized AR record (excluding ephemeral metadata)."""
    canonical = {
        "response_id": normalized_record.get("response_id"),
        "request_number": normalized_record.get("request_number"),
        "revision_number": normalized_record.get("revision_number"),
        "overall_status": normalized_record.get("overall_status"),
        "requestor_email": normalized_record.get("requestor_email"),
        "requestor_participant_id": normalized_record.get("requestor_participant_id"),
        "submitted_at": (
            normalized_record["submitted_at"].isoformat()
            if normalized_record.get("submitted_at") is not None
            else None
        ),
        "total_recipients": normalized_record.get("total_recipients"),
        "edit_response_url": normalized_record.get("edit_response_url"),
        "recipients": [
            {
                "slot": r.get("recipient_slot"),
                "email": r.get("recipient_email"),
                "participant_id": r.get("participant_id"),
                "order": r.get("recipient_order"),
                "role": r.get("role"),
                "status": r.get("recipient_status"),
                "issue_date": (
                    r["issue_date"].isoformat() if r.get("issue_date") is not None else None
                ),
                "response_date": (
                    r["response_date"].isoformat() if r.get("response_date") is not None else None
                ),
                "comment": r.get("comment"),
                "private_message": r.get("private_message"),
                "raw_settings": r.get("raw_settings"),
            }
            for r in normalized_record.get("recipients", [])
        ],
    }
    serialized = json.dumps(canonical, sort_keys=True, ensure_ascii=True, default=str)
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()
