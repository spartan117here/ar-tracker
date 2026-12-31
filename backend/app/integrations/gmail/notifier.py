"""Gmail integration placeholder preserving the existing automated notification workflow.

IMPORTANT: Do not recreate, replace, or send duplicate Gmail notifications.
This module exists only as a future read-only auditing interface.
"""

from typing import Protocol


class GmailAuditReader(Protocol):
    def fetch_thread_metadata(self, request_number: str) -> list[dict]:
        """Future read-only interface for optional email audit correlation."""
        ...
