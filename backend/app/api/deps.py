from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.permissions import can_manage_sync, can_view_all_branches, can_view_private_messages
from app.core.security import decode_access_token
from app.db.models import UserAccount
from app.db.session import get_db

_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> UserAccount:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "unauthorized", "message": "Missing bearer token"},
        )
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = payload.get("sub")
        if not user_id:
            raise ValueError("Missing subject claim")
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "invalid_token", "message": "Invalid or expired access token"},
        )

    user = (
        db.execute(
            select(UserAccount)
            .options(joinedload(UserAccount.role), joinedload(UserAccount.branch))
            .where(UserAccount.id == user_id, UserAccount.is_active.is_(True))
        )
        .unique()
        .scalar_one_or_none()
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "user_not_found", "message": "User account not found or inactive"},
        )
    return user


def require_sync_admin(
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> UserAccount:
    role_name = current_user.role.name if current_user.role else None
    if not (current_user.role and current_user.role.can_manage_sync) and not can_manage_sync(role_name):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "forbidden", "message": "Administrator privileges required"},
        )
    return current_user


def user_can_see_private_messages(user: UserAccount) -> bool:
    role_name = user.role.name if user.role else None
    return bool(
        (user.role and user.role.can_view_private_messages) or can_view_private_messages(role_name)
    )


def user_can_see_all_branches(user: UserAccount) -> bool:
    role_name = user.role.name if user.role else None
    return bool(
        (user.role and user.role.can_view_all_branches) or can_view_all_branches(role_name)
    )
