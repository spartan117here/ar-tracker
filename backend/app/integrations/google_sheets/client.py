"""Read-only Google Sheets API client using service account credentials."""

import json
from typing import Any

from app.config import get_settings


class GoogleSheetsClient:
    """Fetches rows from the source Google Sheet dynamically using row 1 as headers.

    Never writes to or modifies the source Google Sheet.
    """

    SCOPES = ("https://www.googleapis.com/auth/spreadsheets.readonly",)

    def __init__(self) -> None:
        settings = get_settings()
        self.spreadsheet_id = settings.GOOGLE_SHEETS_SPREADSHEET_ID
        self.worksheet_name = settings.GOOGLE_SHEETS_WORKSHEET_NAME
        self.service_account_json = settings.GOOGLE_SERVICE_ACCOUNT_JSON

    @property
    def is_configured(self) -> bool:
        return bool(self.spreadsheet_id and self.service_account_json)

    def fetch_all_rows(self) -> list[dict[str, Any]]:
        if not self.is_configured:
            raise RuntimeError("Google Sheets integration is not configured")

        from google.oauth2 import service_account
        from googleapiclient.discovery import build

        info = json.loads(self.service_account_json)
        credentials = service_account.Credentials.from_service_account_info(
            info, scopes=list(self.SCOPES)
        )
        service = build("sheets", "v4", credentials=credentials, cache_discovery=False)
        result = (
            service.spreadsheets()
            .values()
            .get(spreadsheetId=self.spreadsheet_id, range=self.worksheet_name)
            .execute()
        )
        values: list[list[Any]] = result.get("values", [])
        if not values:
            return []

        headers = [str(h).strip() for h in values[0]]
        rows: list[dict[str, Any]] = []
        for raw_row in values[1:]:
            row_dict = {
                headers[i]: (raw_row[i] if i < len(raw_row) else "")
                for i in range(len(headers))
                if headers[i]
            }
            if any(str(v).strip() for v in row_dict.values()):
                rows.append(row_dict)
        return rows
