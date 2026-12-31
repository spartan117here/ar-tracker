from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, description="Username or email address")
    password: str = Field(min_length=1)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8, description="New password (minimum 8 characters)")


class ChangePasswordResponse(BaseModel):
    status: str
    message: str


class UpdateProfileRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=150)
    email: EmailStr


class UserProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    username: str
    email: str
    full_name: str
    role: str
    must_change_password: bool = False
    branch_id: UUID | None = None
    branch_name: str | None = None
    can_view_all_branches: bool = False
    can_view_private_messages: bool = False
    can_manage_sync: bool = False


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserProfile


class HealthResponse(BaseModel):
    status: str
    app: str
    version: str
    environment: str
    database_connected: bool
    database_error: str | None = None
    google_sheets_configured: bool
    webhook_enabled: bool
    workflow_strategy: str


class PaginatedMeta(BaseModel):
    page: int
    page_size: int
    total: int
    total_pages: int


class BranchSummary(BaseModel):
    id: UUID
    code: str
    name: str
    city: str | None = None
    is_active: bool
    display_order: int


class BranchCreateRequest(BaseModel):
    code: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=120)
    city: str | None = Field(default=None, max_length=100)
    display_order: int = 0


class BranchRequestorMappingOut(BaseModel):
    id: UUID
    branch_id: UUID
    branch_name: str
    requestor_email: str
    is_verified: bool
    notes: str | None = None
    updated_at: datetime


class BranchRequestorMappingCreate(BaseModel):
    branch_id: UUID
    requestor_email: EmailStr
    is_verified: bool = True
    notes: str | None = None


class DeadLetterItem(BaseModel):
    id: UUID
    source: str
    source_response_id: str | None = None
    request_number: str | None = None
    error_type: str | None = None
    error_message: str
    retry_count: int
    max_retries: int
    status: str
    next_retry_at: datetime | None = None
    last_attempted_at: datetime | None = None
    resolved_at: datetime | None = None
    created_at: datetime


class ARRecipientOut(BaseModel):
    id: UUID
    recipient_slot: int
    participant_id: str | None = None
    recipient_email: str
    recipient_order: int | None = None
    role: str | None = None
    recipient_status: str | None = None
    workflow_state: str
    is_actionable: bool
    pending_days: float | None = None
    pending_hours: float | None = None
    response_hours: float | None = None
    explanation: str
    issue_date: datetime | None = None
    response_date: datetime | None = None
    comment: str | None = None
    private_message: str | None = None


class ARRequestListItem(BaseModel):
    id: UUID
    response_id: str
    request_number: str
    revision_number: int
    overall_status: str
    branch_id: UUID | None = None
    branch_name: str | None = None
    requestor_email: str
    submitted_at: datetime | None = None
    total_recipients: int | None = None
    current_pending_recipients: list[str] = Field(default_factory=list)
    current_pending_roles: list[str] = Field(default_factory=list)
    max_pending_days: float | None = None
    updated_at: datetime


class ARRequestDetail(ARRequestListItem):
    requestor_participant_id: str | None = None
    edit_response_url: str | None = None
    source_row_number: int | None = None
    source_sheet_identifier: str | None = None
    workflow_strategy: str
    workflow_summary: str
    recipients: list[ARRecipientOut] = Field(default_factory=list)


class ARRequestListResponse(BaseModel):
    items: list[ARRequestListItem]
    meta: PaginatedMeta


class ActivityHistoryItem(BaseModel):
    id: UUID
    ar_recipient_id: UUID | None = None
    field_changed: str
    previous_value: str | None = None
    new_value: str | None = None
    source_response_id: str
    change_origin: str
    event_timestamp: datetime


class RevisionHistoryItem(BaseModel):
    id: UUID
    request_number: str
    ar_request_id: UUID
    previous_ar_request_id: UUID | None = None
    revision_number: int
    source_response_id: str
    overall_status_snapshot: str
    change_summary: str | None = None
    revision_detected_at: datetime


class PendingItem(BaseModel):
    ar_request_id: UUID
    request_number: str
    revision_number: int
    branch_name: str | None = None
    requestor_email: str
    recipient_email: str
    role: str | None = None
    issue_date: datetime | None = None
    days_pending: float | None = None
    recipient_status: str | None = None
    workflow_state: str
    overall_status: str
    explanation: str


class PendingListResponse(BaseModel):
    items: list[PendingItem]
    meta: PaginatedMeta


class PendingRecipientSummary(BaseModel):
    recipient_email: str
    pending_count: int
    completed_count: int
    role_distribution: dict[str, int]
    oldest_pending_days: float | None = None
    oldest_request_number: str | None = None
    average_pending_days: float | None = None


class RecipientAnalyticsItem(BaseModel):
    recipient_email: str
    total_assigned: int
    pending_count: int
    completed_count: int
    average_response_hours: float | None = None
    long_pending_count: int
    role_breakdown: dict[str, int]


class BranchAnalyticsItem(BaseModel):
    branch_id: UUID | None = None
    branch_code: str
    branch_name: str
    total_requests: int
    completed_count: int
    in_progress_count: int
    cancelled_count: int
    pending_recipient_actions: int
    average_completion_hours: float | None = None


class DashboardOverviewResponse(BaseModel):
    total_requests: int
    in_progress_count: int
    completed_count: int
    cancelled_count: int
    pending_recipient_actions: int
    average_completion_hours: float | None = None
    oldest_outstanding_request: dict[str, Any] | None = None
    status_distribution: list[dict[str, Any]]
    branch_distribution: list[dict[str, Any]]
    recent_activity: list[ActivityHistoryItem]
    workflow_strategy: str


class SyncLogItem(BaseModel):
    id: UUID
    sync_type: str
    status: str
    started_at: datetime
    completed_at: datetime | None = None
    rows_scanned: int
    rows_inserted: int
    rows_updated: int
    rows_unchanged: int
    error_count: int
    failure_details: dict[str, Any] | None = None


class SyncStatusResponse(BaseModel):
    last_successful_sync: SyncLogItem | None = None
    latest_sync: SyncLogItem | None = None
    dead_letter_pending_count: int
    dead_letter_exhausted_count: int
    google_sheets_configured: bool
    webhook_enabled: bool
    reconciliation_enabled: bool
    reconciliation_interval_minutes: int


class WebhookPayload(BaseModel):
    event_id: str | None = None
    spreadsheet_id: str | None = None
    worksheet_name: str | None = None
    row: dict[str, Any] | None = None
    rows: list[dict[str, Any]] | None = None
