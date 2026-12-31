"""Idempotent database seed/bootstrap script for roles and initial admin account.

Usage:
    python -m app.db.seed

Reads credentials exclusively from environment variables:
    INITIAL_ADMIN_USERNAME
    INITIAL_ADMIN_EMAIL (optional; defaults to '<username>@local.psm')
    INITIAL_ADMIN_PASSWORD
    INITIAL_ADMIN_FULL_NAME
    INITIAL_ADMIN_FORCE_PASSWORD_CHANGE (default: true)

Never logs or prints plaintext passwords and never creates duplicate accounts.
"""

import logging

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.logging import configure_logging
from app.core.security import hash_password
from app.db.models import UserAccount, UserRole
from app.db.session import SessionLocal

logger = logging.getLogger(__name__)

DEFAULT_ROLES = [
    {
        "name": "administrator",
        "description": "Full system access including sync administration and user management.",
        "can_view_all_branches": True,
        "can_view_private_messages": True,
        "can_manage_sync": True,
    },
    {
        "name": "agm",
        "description": "Executive monitoring across all branches including private messages.",
        "can_view_all_branches": True,
        "can_view_private_messages": True,
        "can_manage_sync": False,
    },
    {
        "name": "manager",
        "description": "Branch-scoped monitoring without private messages or sync admin rights.",
        "can_view_all_branches": False,
        "can_view_private_messages": False,
        "can_manage_sync": False,
    },
]


def seed_roles(db: Session) -> dict[str, UserRole]:
    roles: dict[str, UserRole] = {}
    for spec in DEFAULT_ROLES:
        existing = db.execute(select(UserRole).where(UserRole.name == spec["name"])).scalar_one_or_none()
        if existing is None:
            existing = UserRole(**spec)
            db.add(existing)
            db.flush()
            logger.info("Created role: %s", spec["name"])
        roles[spec["name"]] = existing
    return roles


def seed_initial_admin(db: Session, admin_role: UserRole) -> bool:
    """Create the initial administrator if configured and not already present.

    Returns True if created, False if skipped or already existing.
    """
    settings = get_settings()
    username = settings.INITIAL_ADMIN_USERNAME.strip().lower()
    password = settings.INITIAL_ADMIN_PASSWORD

    if not username or not password:
        logger.info("Initial admin seed skipped (INITIAL_ADMIN_USERNAME or INITIAL_ADMIN_PASSWORD not set).")
        return False

    email = (settings.INITIAL_ADMIN_EMAIL.strip().lower()) or f"{username}@local.psm"
    existing = db.execute(
        select(UserAccount).where(or_(UserAccount.username == username, UserAccount.email == email))
    ).scalar_one_or_none()
    if existing is not None:
        logger.info("Initial admin account already exists (username=%s); skipping duplicate.", existing.username)
        return False

    user = UserAccount(
        username=username,
        email=email,
        full_name=settings.INITIAL_ADMIN_FULL_NAME.strip() or "PSM Administrator",
        password_hash=hash_password(password),
        must_change_password=settings.INITIAL_ADMIN_FORCE_PASSWORD_CHANGE,
        role_id=admin_role.id,
        branch_id=None,
        is_active=True,
    )
    db.add(user)
    db.flush()
    logger.info("Created initial administrator account (username=%s, must_change_password=%s).", username, user.must_change_password)
    return True


def run_seed() -> None:
    configure_logging("INFO")
    db = SessionLocal()
    try:
        roles = seed_roles(db)
        seed_initial_admin(db, roles["administrator"])
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
