from enum import StrEnum


class RoleName(StrEnum):
    ADMIN = "administrator"
    AGM = "agm"
    MANAGER = "manager"


# Roles allowed to view private recipient messages/comments
PRIVATE_MESSAGE_ROLES = {RoleName.ADMIN.value, RoleName.AGM.value}

# Roles allowed to trigger manual sync reconciliation / dead-letter retry
SYNC_ADMIN_ROLES = {RoleName.ADMIN.value}

# Roles allowed to view all branches without restriction
ALL_BRANCH_ROLES = {RoleName.ADMIN.value, RoleName.AGM.value}


def can_view_private_messages(role: str | None) -> bool:
    return bool(role and role.lower() in PRIVATE_MESSAGE_ROLES)


def can_manage_sync(role: str | None) -> bool:
    return bool(role and role.lower() in SYNC_ADMIN_ROLES)


def can_view_all_branches(role: str | None) -> bool:
    return bool(role and role.lower() in ALL_BRANCH_ROLES)
