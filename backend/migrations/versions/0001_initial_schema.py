"""Initial normalized schema for PSM AR Tracker.

Revision ID: 0001_initial_schema
Revises: None
Create Date: 2026-12-31
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _json_type() -> sa.types.TypeEngine:
    return sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "branches",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("city", sa.String(length=100), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("display_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("code", name="uq_branches_code"),
        sa.UniqueConstraint("name", name="uq_branches_name"),
    )
    op.create_index("ix_branches_code", "branches", ["code"])

    op.create_table(
        "branch_requestor_mappings",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("branch_id", sa.Uuid(), sa.ForeignKey("branches.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("requestor_email", sa.String(length=255), nullable=False),
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("requestor_email", name="uq_branch_requestor_email"),
    )
    op.create_index("ix_branch_requestor_mappings_branch_id", "branch_requestor_mappings", ["branch_id"])
    op.create_index("ix_branch_requestor_mappings_requestor_email", "branch_requestor_mappings", ["requestor_email"])

    op.create_table(
        "user_roles",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("name", sa.String(length=50), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=True),
        sa.Column("can_view_all_branches", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("can_view_private_messages", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("can_manage_sync", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("name", name="uq_user_roles_name"),
    )
    op.create_index("ix_user_roles_name", "user_roles", ["name"])

    op.create_table(
        "user_accounts",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role_id", sa.Uuid(), sa.ForeignKey("user_roles.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("branch_id", sa.Uuid(), sa.ForeignKey("branches.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("email", name="uq_user_accounts_email"),
    )
    op.create_index("ix_user_accounts_email", "user_accounts", ["email"])
    op.create_index("ix_user_accounts_role_id", "user_accounts", ["role_id"])
    op.create_index("ix_user_accounts_branch_id", "user_accounts", ["branch_id"])

    op.create_table(
        "ar_requests",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("response_id", sa.String(length=128), nullable=False),
        sa.Column("request_number", sa.String(length=64), nullable=False),
        sa.Column("revision_number", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("overall_status", sa.String(length=64), nullable=False),
        sa.Column("requestor_email", sa.String(length=255), nullable=False),
        sa.Column("requestor_participant_id", sa.String(length=64), nullable=True),
        sa.Column("branch_id", sa.Uuid(), sa.ForeignKey("branches.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("total_recipients", sa.Integer(), nullable=True),
        sa.Column("edit_response_url", sa.Text(), nullable=True),
        sa.Column("source_row_number", sa.Integer(), nullable=True),
        sa.Column("source_sheet_identifier", sa.String(length=255), nullable=True),
        sa.Column("source_created_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("source_updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("content_hash", sa.String(length=64), nullable=True),
        sa.Column("raw_source_payload", _json_type(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("response_id", "revision_number", name="uq_ar_requests_response_revision"),
    )
    op.create_index("ix_ar_requests_response_id", "ar_requests", ["response_id"])
    op.create_index("ix_ar_requests_request_number", "ar_requests", ["request_number"])
    op.create_index("ix_ar_requests_overall_status", "ar_requests", ["overall_status"])
    op.create_index("ix_ar_requests_requestor_email", "ar_requests", ["requestor_email"])
    op.create_index("ix_ar_requests_branch_id", "ar_requests", ["branch_id"])
    op.create_index("ix_ar_requests_submitted_at", "ar_requests", ["submitted_at"])
    op.create_index("ix_ar_requests_content_hash", "ar_requests", ["content_hash"])

    op.create_table(
        "ar_recipients",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("ar_request_id", sa.Uuid(), sa.ForeignKey("ar_requests.id", ondelete="CASCADE"), nullable=False),
        sa.Column("recipient_slot", sa.Integer(), nullable=False),
        sa.Column("participant_id", sa.String(length=64), nullable=True),
        sa.Column("recipient_email", sa.String(length=255), nullable=False),
        sa.Column("recipient_order", sa.Integer(), nullable=True),
        sa.Column("role", sa.String(length=128), nullable=True),
        sa.Column("recipient_status", sa.String(length=64), nullable=True),
        sa.Column("issue_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("response_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("comment", sa.Text(), nullable=True),
        sa.Column("private_message", sa.Text(), nullable=True),
        sa.Column("raw_settings", _json_type(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("ar_request_id", "recipient_slot", name="uq_ar_recipient_request_slot"),
    )
    op.create_index("ix_ar_recipients_ar_request_id", "ar_recipients", ["ar_request_id"])
    op.create_index("ix_ar_recipients_participant_id", "ar_recipients", ["participant_id"])
    op.create_index("ix_ar_recipients_recipient_email", "ar_recipients", ["recipient_email"])
    op.create_index("ix_ar_recipients_recipient_order", "ar_recipients", ["recipient_order"])
    op.create_index("ix_ar_recipients_role", "ar_recipients", ["role"])
    op.create_index("ix_ar_recipients_recipient_status", "ar_recipients", ["recipient_status"])

    op.create_table(
        "ar_revision_history",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("request_number", sa.String(length=64), nullable=False),
        sa.Column("ar_request_id", sa.Uuid(), sa.ForeignKey("ar_requests.id", ondelete="CASCADE"), nullable=False),
        sa.Column("previous_ar_request_id", sa.Uuid(), sa.ForeignKey("ar_requests.id", ondelete="SET NULL"), nullable=True),
        sa.Column("revision_number", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("source_response_id", sa.String(length=128), nullable=False),
        sa.Column("overall_status_snapshot", sa.String(length=64), nullable=False),
        sa.Column("change_summary", sa.Text(), nullable=True),
        sa.Column("revision_detected_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("ar_request_id", name="uq_ar_revision_history_request"),
    )
    op.create_index("ix_ar_revision_history_request_number", "ar_revision_history", ["request_number"])
    op.create_index("ix_ar_revision_history_ar_request_id", "ar_revision_history", ["ar_request_id"])

    op.create_table(
        "ar_activity_history",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("ar_request_id", sa.Uuid(), sa.ForeignKey("ar_requests.id", ondelete="CASCADE"), nullable=False),
        sa.Column("ar_recipient_id", sa.Uuid(), sa.ForeignKey("ar_recipients.id", ondelete="SET NULL"), nullable=True),
        sa.Column("field_changed", sa.String(length=128), nullable=False),
        sa.Column("previous_value", sa.Text(), nullable=True),
        sa.Column("new_value", sa.Text(), nullable=True),
        sa.Column("source_response_id", sa.String(length=128), nullable=False),
        sa.Column("change_origin", sa.String(length=64), nullable=False),
        sa.Column("event_timestamp", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ar_activity_history_ar_request_id", "ar_activity_history", ["ar_request_id"])
    op.create_index("ix_ar_activity_history_ar_recipient_id", "ar_activity_history", ["ar_recipient_id"])
    op.create_index("ix_ar_activity_history_field_changed", "ar_activity_history", ["field_changed"])
    op.create_index("ix_ar_activity_history_source_response_id", "ar_activity_history", ["source_response_id"])
    op.create_index("ix_ar_activity_history_event_timestamp", "ar_activity_history", ["event_timestamp"])

    op.create_table(
        "ar_sync_logs",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("sync_type", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("rows_scanned", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rows_inserted", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rows_updated", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rows_unchanged", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("error_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("failure_details", _json_type(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ar_sync_logs_sync_type", "ar_sync_logs", ["sync_type"])
    op.create_index("ix_ar_sync_logs_status", "ar_sync_logs", ["status"])
    op.create_index("ix_ar_sync_logs_started_at", "ar_sync_logs", ["started_at"])

    op.create_table(
        "ar_sync_dead_letters",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("source", sa.String(length=64), nullable=False),
        sa.Column("source_response_id", sa.String(length=128), nullable=True),
        sa.Column("request_number", sa.String(length=64), nullable=True),
        sa.Column("payload", _json_type(), nullable=False),
        sa.Column("error_message", sa.Text(), nullable=False),
        sa.Column("error_type", sa.String(length=128), nullable=True),
        sa.Column("retry_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("max_retries", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending_retry"),
        sa.Column("next_retry_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_attempted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ar_sync_dead_letters_source", "ar_sync_dead_letters", ["source"])
    op.create_index("ix_ar_sync_dead_letters_source_response_id", "ar_sync_dead_letters", ["source_response_id"])
    op.create_index("ix_ar_sync_dead_letters_request_number", "ar_sync_dead_letters", ["request_number"])
    op.create_index("ix_ar_sync_dead_letters_status", "ar_sync_dead_letters", ["status"])
    op.create_index("ix_ar_sync_dead_letters_next_retry_at", "ar_sync_dead_letters", ["next_retry_at"])


def downgrade() -> None:
    op.drop_table("ar_sync_dead_letters")
    op.drop_table("ar_sync_logs")
    op.drop_table("ar_activity_history")
    op.drop_table("ar_revision_history")
    op.drop_table("ar_recipients")
    op.drop_table("ar_requests")
    op.drop_table("user_accounts")
    op.drop_table("user_roles")
    op.drop_table("branch_requestor_mappings")
    op.drop_table("branches")
