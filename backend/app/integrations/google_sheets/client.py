"""Read-only Google Sheets API client using service account credentials."""

import json
from typing import Any

from app.config import get_settings

REQUIRED_SERVICE_ACCOUNT_FIELDS = ("type", "client_email", "private_key", "token_uri")


class GoogleSheetsError(Exception):
    """Secret-free error raised for Google Sheets configuration or API failures."""

    def __init__(self, code: str, message: str, status_code: int = 502) -> None:
        self.code = code
        self.message = message
        self.status_code = status_code
        super().__init__(message)


def parse_service_account_info(raw_value: str) -> dict[str, Any]:
    """Safely parse and validate GOOGLE_SERVICE_ACCOUNT_JSON without exposing secrets."""
    text = (raw_value or "").strip()
    if len(text) >= 2 and text[0] == text[-1] and text[0] in ("'", '"'):
        text = text[1:-1].strip()

    if not text:
        raise GoogleSheetsError(
            code="invalid_service_account_json",
            message="GOOGLE_SERVICE_ACCOUNT_JSON is empty.",
            status_code=500,
        )

    try:
        info = json.loads(text)
    except json.JSONDecodeError:
        raise GoogleSheetsError(
            code="invalid_service_account_json",
            message="GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.",
            status_code=500,
        )

    if not isinstance(info, dict):
        raise GoogleSheetsError(
            code="invalid_service_account_json",
            message="GOOGLE_SERVICE_ACCOUNT_JSON must be a JSON object.",
            status_code=500,
        )

    missing = [field for field in REQUIRED_SERVICE_ACCOUNT_FIELDS if not str(info.get(field) or "").strip()]
    if missing:
        raise GoogleSheetsError(
            code="invalid_service_account_json",
            message=f"GOOGLE_SERVICE_ACCOUNT_JSON is missing required field(s): {', '.join(missing)}.",
            status_code=500,
        )

    if info.get("type") != "service_account":
        raise GoogleSheetsError(
            code="invalid_service_account_json",
            message="GOOGLE_SERVICE_ACCOUNT_JSON 'type' must be 'service_account'.",
            status_code=500,
        )

    # Normalize escaped newlines commonly introduced by env-var serialization
    private_key = info.get("private_key")
    if isinstance(private_key, str) and "\\n" in private_key:
        info = dict(info)
        info["private_key"] = private_key.replace("\\n", "\n")

    return info


def format_worksheet_range(worksheet_name: str) -> str:
    """Quote a worksheet name using Google Sheets A1 notation (escaping apostrophes)."""
    name = (worksheet_name or "").strip()
    if not name:
        raise GoogleSheetsError(
            code="worksheet_range_error",
            message="GOOGLE_SHEETS_WORKSHEET_NAME is empty.",
            status_code=400,
        )
    escaped = name.replace("'", "''")
    return f"'{escaped}'"


def _map_http_error(exc: Exception) -> GoogleSheetsError:
    status = getattr(getattr(exc, "resp", None), "status", None)
    if status == 400:
        return GoogleSheetsError(
            code="worksheet_range_error",
            message="Google Sheets rejected the worksheet range (HTTP 400). Verify GOOGLE_SHEETS_WORKSHEET_NAME matches the exact tab name.",
            status_code=502,
        )
    if status == 403:
        return GoogleSheetsError(
            code="sheets_permission_denied",
            message="Google Sheets access denied (HTTP 403). Verify the spreadsheet is shared with the service account and the Sheets API is enabled.",
            status_code=502,
        )
    if status == 404:
        return GoogleSheetsError(
            code="spreadsheet_not_found",
            message="Google Spreadsheet not found (HTTP 404). Verify GOOGLE_SHEETS_SPREADSHEET_ID.",
            status_code=502,
        )
    return GoogleSheetsError(
        code="sheets_api_error",
        message=f"Google Sheets API request failed (HTTP {status or 'unknown'}).",
        status_code=502,
    )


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
            raise GoogleSheetsError(
                code="sheets_not_configured",
                message="Google Sheets integration is not configured.",
                status_code=503,
            )

        info = parse_service_account_info(self.service_account_json)
        range_ref = format_worksheet_range(self.worksheet_name)

        from google.oauth2 import service_account
        from googleapiclient.discovery import build
        from googleapiclient.errors import HttpError

        try:
            credentials = service_account.Credentials.from_service_account_info(
                info, scopes=list(self.SCOPES)
            )
            service = build("sheets", "v4", credentials=credentials, cache_discovery=False)
        except Exception as exc:
            raise GoogleSheetsError(
                code="invalid_service_account_json",
                message=f"Failed to initialize Google Sheets credentials ({type(exc).__name__}).",
                status_code=500,
            )

        try:
            result = (
                service.spreadsheets()
                .values()
                .get(spreadsheetId=self.spreadsheet_id, range=range_ref)
                .execute()
            )
        except HttpError as exc:
            raise _map_http_error(exc)
        except Exception as exc:
            raise GoogleSheetsError(
                code="sheets_api_error",
                message=f"Google Sheets API call failed ({type(exc).__name__}).",
                status_code=502,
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
