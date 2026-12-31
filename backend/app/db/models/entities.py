  import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

JSONType = JSON().with_variant(JSONB(), "postgresql")


class Branch(Base, TimestampMixin):
    """Configurable branch master table (supports the 11 PSM branches)."""

    __tablename__ = "branches"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    requestor_mappings: Mapped[list["BranchRequestorMapping"]] = relationship(
        back_populates="branch", cascade="all, delete-orphan"
    )
    ar_requests: Mapped[list["ARRequest"]] = relationship(back_populates="branch")


class BranchRequestorMapping(Base, TimestampMixin):
    """Verified mapping from requestor email to a branch. Never inferred automatically."""

    __tablename__ = "branch_requestor_mappings"
    __table_args__ = (
        UniqueConstraint("requestor_email", name="uq_branch_requestor_email"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    branch_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("branches.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    requestor_email: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    branch: Mapped["Branch"] = relationship(back_populates="requestor_mappings")


class UserRole(Base, TimestampMixin):
    __tablename__ = "user_roles"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    can_view_all_branches: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    can_view_private_messages: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    can_manage_sync: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    users: Mapped[list["UserAccount"]] = relationship(back_populates="role")


class UserAccount(Base, TimestampMixin):
    __tablename__ = "user_accounts"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    must_change_password: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    role_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("user_roles.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    branch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("branches.id", ondelete="RESTRICT"), index=True, nullable=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    role: Mapped["UserRole"] = relationship(back_populates="users")
    branch: Mapped["Branch | None"] = relationship()


class ARRequest(Base, TimestampMixin):
    """Normalized request-level record for an Approval Request revision."""

    __tablename__ = "ar_requests"
    __table_args__ = (
        UniqueConstraint("response_id", "revision_number", name="uq_ar_requests_response_revision"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    response_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    request_number: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    revision_number: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    overall_status: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    requestor_email: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    requestor_participant_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    branch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("branches.id", ondelete="RESTRICT"), index=True, nullable=True
    )
    submitted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), index=True, nullable=True
    )
    total_recipients: Mapped[int | None] = mapped_column(Integer, nullable=True)
    edit_response_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    source_row_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_sheet_identifier: Mapped[str | None] = mapped_column(String(255), nullable=True)
    source_created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    source_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    content_hash: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    raw_source_payload: Mapped[dict[str, Any]] = mapped_column(JSONType, default=dict, nullable=False)

    branch: Mapped["Branch | None"] = relationship(back_populates="ar_requests")
    recipients: Mapped[list["ARRecipient"]] = relationship(
        back_populates="ar_request",
        cascade="all, delete-orphan",
        order_by="ARRecipient.recipient_slot",
    )
    activity_logs: Mapped[list["ARActivityHistory"]] = relationship(
        back_populates="ar_request", cascade="all, delete-orphan"
    )


class ARRecipient(Base, TimestampMixin):
    """One record per recipient per AR request revision (supports 1..10+ dynamically)."""

    __tablename__ = "ar_recipients"
    __table_args__ = (
        UniqueConstraint("ar_request_id", "recipient_slot", name="uq_ar_recipient_request_slot"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    ar_request_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("ar_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    recipient_slot: Mapped[int] = mapped_column(Integer, nullable=False)
    participant_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    recipient_email: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    recipient_order: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    role: Mapped[str | None] = mapped_column(String(128), index=True, nullable=True)
    recipient_status: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    issue_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    response_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    private_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    raw_settings: Mapped[dict[str, Any] | None] = mapped_column(JSONType, nullable=True)

    ar_request: Mapped["ARRequest"] = relationship(back_populates="recipients")


class ARRevisionHistory(Base, TimestampMixin):
    """Explicit lineage between revisions of an AR request."""

    __tablename__ = "ar_revision_history"
    __table_args__ = (
        UniqueConstraint("ar_request_id", name="uq_ar_revision_history_request"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    request_number: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    ar_request_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("ar_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    previous_ar_request_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("ar_requests.id", ondelete="SET NULL"), nullable=True
    )
    revision_number: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    source_response_id: Mapped[str] = mapped_column(String(128), nullable=False)
    overall_status_snapshot: Mapped[str] = mapped_column(String(64), nullable=False)
    change_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    revision_detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class ARActivityHistory(Base):
    """Field-level change audit log produced during synchronization."""

    __tablename__ = "ar_activity_history"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    ar_request_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("ar_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    ar_recipient_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("ar_recipients.id", ondelete="SET NULL"), index=True, nullable=True
    )
    field_changed: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    previous_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    new_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_response_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    change_origin: Mapped[str] = mapped_column(String(64), nullable=False)
    event_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, nullable=False)

    ar_request: Mapped["ARRequest"] = relationship(back_populates="activity_logs")


class ARSyncLog(Base, TimestampMixin):
    """Execution log for historical imports, webhooks, reconciliations, and retries."""

    __tablename__ = "ar_sync_logs"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    sync_type: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rows_scanned: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    rows_inserted: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    rows_updated: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    rows_unchanged: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    failure_details: Mapped[dict[str, Any] | None] = mapped_column(JSONType, nullable=True)


class ARSyncDeadLetter(Base, TimestampMixin):
    """Dead-letter queue for failed sync/webhook payloads supporting bounded retry."""

    __tablename__ = "ar_sync_dead_letters"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    source: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    source_response_id: Mapped[str | None] = mapped_column(String(128), index=True, nullable=True)
    request_number: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    payload: Mapped[dict[str, Any]] = mapped_column(JSONType, nullable=False)
    error_message: Mapped[str] = mapped_column(Text, nullable=False)
    error_type: Mapped[str | None] = mapped_column(String(128), nullable=True)
    retry_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    max_retries: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    status: Mapped[str] = mapped_column(String(32), index=True, default="pending_retry", nullable=False)
    next_retry_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True, nullable=True)
    last_attempted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
