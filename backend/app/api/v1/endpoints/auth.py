from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, user_can_see_all_branches, user_can_see_private_messages
from app.config import get_settings
from app.core.security import create_access_token, verify_password
from app.db.models import UserAccount
from app.db.session import get_db
from app.schemas.common import LoginRequest, TokenResponse, UserProfile

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _to_profile(user: UserAccount) -> UserProfile:
    role_name = user.role.name if user.role else "unknown"
    return UserProfile(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=role_name,
        branch_id=user.branch_id,
        branch_name=user.branch.name if user.branch else None,
        can_view_all_branches=user_can_see_all_branches(user),
        can_view_private_messages=user_can_see_private_messages(user),
        can_manage_sync=bool(user.role and user.role.can_manage_sync) or role_name.lower() == "administrator",
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Annotated[Session, Depends(get_db)]) -> TokenResponse:
    email_norm = payload.email.strip().lower()
    user = (
        db.execute(
            select(UserAccount)
            .options(joinedload(UserAccount.role), joinedload(UserAccount.branch))
            .where(UserAccount.email == email_norm)
        )
        .unique()
        .scalar_one_or_none()
    )
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "invalid_credentials", "message": "Invalid email or password"},
        )

    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    settings = get_settings()
    token = create_access_token(subject=str(user.id), role=user.role.name if user.role else "user")
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        user=_to_profile(user),
    )


@router.get("/me", response_model=UserProfile)
def get_me(current_user: Annotated[UserAccount, Depends(get_current_user)]) -> UserProfile:
    return _to_profile(current_user)
