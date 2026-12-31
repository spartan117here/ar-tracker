export interface UserProfile {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: string;
  must_change_password: boolean;
  branch_id: string | null;
  branch_name: string | null;
  can_view_all_branches: boolean;
  can_view_private_messages: boolean;
  can_manage_sync: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in_minutes: number;
  user: UserProfile;
}

export interface HealthResponse {
  status: string;
  app: string;
  version: string;
  environment: string;
  database_connected: boolean;
  database_error: string | null;
  google_sheets_configured: boolean;
  webhook_enabled: boolean;
  workflow_strategy: string;
}

export interface PaginatedMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface BranchSummary {
  id: string;
  code: string;
  name: string;
  city: string | null;
  is_active: boolean;
  display_order: number;
}

export interface BranchRequestorMapping {
  id: string;
  branch_id: string;
  branch_name: string;
  requestor_email: string;
  is_verified: boolean;
  notes: string | null;
  updated_at: string;
}

export interface DeadLetterItem {
  id: string;
  source: string;
  source_response_id: string | null;
  request_number: string | null;
  error_type: string | null;
  error_message: string;
  retry_count: number;
  max_retries: number;
  status: string;
  next_retry_at: string | null;
  last_attempted_at: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface ARRecipient {
  id: string;
  recipient_slot: number;
  participant_id: string | null;
  recipient_email: string;
  recipient_order: number | null;
  role: string | null;
  recipient_status: string | null;
  workflow_state: "pending_action" | "awaiting_turn" | "responded" | "completed" | "cancelled" | string;
  is_actionable: boolean;
  pending_days: number | null;
  pending_hours: number | null;
  response_hours: number | null;
  explanation: string;
  issue_date: string | null;
  response_date: string | null;
  comment: string | null;
  private_message: string | null;
}

export interface ARRequestListItem {
  id: string;
  response_id: string;
  request_number: string;
  revision_number: number;
  overall_status: string;
  branch_id: string | null;
  branch_name: string | null;
  requestor_email: string;
  submitted_at: string | null;
  total_recipients: number | null;
  current_pending_recipients: string[];
  current_pending_roles: string[];
  max_pending_days: number | null;
  updated_at: string;
}

export interface ARRequestDetail extends ARRequestListItem {
  requestor_participant_id: string | null;
  edit_response_url: string | null;
  source_row_number: number | null;
  source_sheet_identifier: string | null;
  workflow_strategy: string;
  workflow_summary: string;
  recipients: ARRecipient[];
}

export interface ARRequestListResponse {
  items: ARRequestListItem[];
  meta: PaginatedMeta;
}

export interface ActivityHistoryItem {
  id: string;
  ar_recipient_id: string | null;
  field_changed: string;
  previous_value: string | null;
  new_value: string | null;
  source_response_id: string;
  change_origin: string;
  event_timestamp: string;
}

export interface RevisionHistoryItem {
  id: string;
  request_number: string;
  ar_request_id: string;
  previous_ar_request_id: string | null;
  revision_number: number;
  source_response_id: string;
  overall_status_snapshot: string;
  change_summary: string | null;
  revision_detected_at: string;
}

export interface PendingItem {
  ar_request_id: string;
  request_number: string;
  revision_number: number;
  branch_name: string | null;
  requestor_email: string;
  recipient_email: string;
  role: string | null;
  issue_date: string | null;
  days_pending: number | null;
  recipient_status: string | null;
  workflow_state: string;
  overall_status: string;
  explanation: string;
}

export interface PendingListResponse {
  items: PendingItem[];
  meta: PaginatedMeta;
}

export interface PendingRecipientSummary {
  recipient_email: string;
  pending_count: number;
  completed_count: number;
  role_distribution: Record<string, number>;
  oldest_pending_days: number | null;
  oldest_request_number: string | null;
  average_pending_days: number | null;
}

export interface RecipientAnalyticsItem {
  recipient_email: string;
  total_assigned: number;
  pending_count: number;
  completed_count: number;
  average_response_hours: number | null;
  long_pending_count: number;
  role_breakdown: Record<string, number>;
}

export interface BranchAnalyticsItem {
  branch_id: string | null;
  branch_code: string;
  branch_name: string;
  total_requests: number;
  completed_count: number;
  in_progress_count: number;
  cancelled_count: number;
  pending_recipient_actions: number;
  average_completion_hours: number | null;
}

export interface DashboardOverviewResponse {
  total_requests: number;
  in_progress_count: number;
  completed_count: number;
  cancelled_count: number;
  pending_recipient_actions: number;
  average_completion_hours: number | null;
  oldest_outstanding_request: {
    id: string;
    request_number: string;
    requestor_email: string;
    branch_name: string | null;
    days_open: number;
    submitted_at: string | null;
  } | null;
  status_distribution: { status: string; count: number }[];
  branch_distribution: { branch: string; count: number }[];
  recent_activity: ActivityHistoryItem[];
  workflow_strategy: string;
}

export interface SyncLogItem {
  id: string;
  sync_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  rows_scanned: number;
  rows_inserted: number;
  rows_updated: number;
  rows_unchanged: number;
  error_count: number;
  failure_details: Record<string, unknown> | null;
}

export interface SyncStatusResponse {
  last_successful_sync: SyncLogItem | null;
  latest_sync: SyncLogItem | null;
  dead_letter_pending_count: number;
  dead_letter_exhausted_count: number;
  google_sheets_configured: boolean;
  webhook_enabled: boolean;
  reconciliation_enabled: boolean;
  reconciliation_interval_minutes: number;
}
