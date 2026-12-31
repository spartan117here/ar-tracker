"""Add username and must_change_password to user_accounts.

Revision ID: 0002_user_username_pw_flag
Revises: 0001_initial_schema
Create Date: 2026-12-31
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_user_username_pw_flag"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "user_accounts",
        sa.Column("username", sa.String(length=80), nullable=True),
    )
    op.add_column(
        "user_accounts",
        sa.Column(
            "must_change_password",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    # Backfill existing rows with email prefix before setting NOT NULL + unique constraint
    op.execute("UPDATE user_accounts SET username = split_part(email, '@', 1) WHERE username IS NULL")
    op.alter_column("user_accounts", "username", nullable=False)
    op.create_unique_constraint("uq_user_accounts_username", "user_accounts", ["username"])
    op.create_index("ix_user_accounts_username", "user_accounts", ["username"])


def downgrade() -> None:
    op.drop_index("ix_user_accounts_username", table_name="user_accounts")
    op.drop_constraint("uq_user_accounts_username", "user_accounts", type_="unique")
    op.drop_column("user_accounts", "must_change_password")
    op.drop_column("user_accounts", "username")
