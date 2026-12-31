import json


def make_sheet_row(
    *,
    response_id: str = "RESP-TEST-001",
    request_number: str = "AR-2026-0001",
    revision: int = 0,
    overall_status: str = "In Progress",
    requestor: str = "manikandan.p@pothysswarnamahal.com",
    recipients: list[dict] | None = None,
    participant_ids_override: str | None = None,
) -> dict:
    recs = recipients if recipients is not None else [
        {
            "email": "suganthi@pothysswarnamahal.com",
            "pid": "58e106",
            "status": "Acknowledged",
            "issue_date": "2026-12-01T10:00:00Z",
            "response_date": "2026-12-01T14:00:00Z",
            "comment": "Checked",
            "settings": json.dumps({"Order": 1, "Role": "Needs to Acknowledge", "Private Message": "Please review"}),
        },
        {
            "email": "muthukumar@pothysswarnamahal.com",
            "pid": "69b6ac",
            "status": "Current",
            "issue_date": "2026-12-01T14:05:00Z",
            "response_date": "",
            "comment": "",
            "settings": json.dumps({"Order": 2, "Role": "Needs to Recommend", "Private Message": "Please recommend"}),
        },
    ]

    row: dict = {
        "Timestamp": "2026-12-01T09:55:00Z",
        "Response Id": response_id,
        "Request #": request_number,
        "Revision #": str(revision),
        "Overall Status": overall_status,
        "Requestor": requestor,
        "Edit Response Url": "https://docs.google.com/forms/d/example/edit",
        "Total Recipients": str(len(recs)),
        "Participant Ids": participant_ids_override
        if participant_ids_override is not None
        else json.dumps(
            {
                "Requestor": {requestor: "d6b2bb"},
                "Recipients": [{r["email"]: r.get("pid", f"pid{i}")} for i, r in enumerate(recs, 1)],
            }
        ),
    }

    for idx, r in enumerate(recs, start=1):
        row[f"Recipient {idx}"] = r["email"]
        row[f"Recipient {idx} Status"] = r.get("status", "")
        row[f"Recipient {idx} Issue Date"] = r.get("issue_date", "")
        row[f"Recipient {idx} Response Date"] = r.get("response_date", "")
        row[f"Recipient {idx} Comment"] = r.get("comment", "")
        row[f"Recipient {idx} Settings"] = r.get("settings", "")

    return row
