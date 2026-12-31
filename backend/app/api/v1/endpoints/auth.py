from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.exc import OperationalError, ProgrammingError
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, user_can_see_all_branches, user_can_see_private_messages
from app.config import get_settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db.models import UserAccount
from app.db.session import get_db
from app.schemas.common import (
    ChangePasswordRequest,
    ChangePasswordResponse,
    LoginRequest,
    TokenResponse,
    UpdateProfileRequest,
    UserProfile,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _to_profile(user: UserAccount) -> UserProfile:
    role_name = user.role.name if user.role else "unknown"
    return UserProfile(
        id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        role=role_name,
        must_change_password=user.must_change_password,
        branch_id=user.branch_id,
        branch_name=user.branch.name if user.branch else None,
        can_view_all_branches=user_can_see_all_branches(user),
        can_view_private_messages=user_can_see_private_messages(user),
        can_manage_sync=bool(user.role and user.role.can_manage_sync) or role_name.lower() == "administrator",
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Annotated[Session, Depends(get_db)]) -> TokenResponse:
    identifier = payload.username.strip().lower()
    try:
        user = (
            db.execute(
                select(UserAccount)
                .options(joinedload(UserAccount.role), joinedload(UserAccount.branch))
                .where(or_(UserAccount.username == identifier, UserAccount.email == identifier))
            )
            .unique()
            .scalar_one_or_none()
        )
    except (OperationalError, ProgrammingError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "database_unavailable",
                "message": "Database is not connected or migrated yet. Start PostgreSQL, run 'alembic upgrade head', and run 'python -m app.db.seed'.",
            },
        )
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "invalid_credentials", "message": "Invalid username or password"},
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


@router.patch("/me", response_model=UserProfile)
def update_me(
    payload: UpdateProfileRequest,
    current_user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> UserProfile:
    new_email = payload.email.strip().lower()
    new_name = payload.full_name.strip()
    if not new_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "invalid_name", "message": "Name cannot be empty"},
        )
    if new_email != current_user.email:
        conflict = db.execute(
            select(UserAccount).where(UserAccount.email == new_email, UserAccount.id != current_user.id)
        ).scalar_one_or_none()
        if conflict is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "email_in_use", "message": "That email is already associated with another account"},
            )
        current_user.email = new_email

    current_user.full_name = new_name
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return _to_profile(current_user)


@router.post("/change-password", response_model=ChangePasswordResponse)
def change_password(
    payload: ChangePasswordRequest,
    current_user: Annotated[UserAccount, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> ChangePasswordResponse:
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "invalid_current_password", "message": "Current password is incorrect"},
        )
    if payload.new_password == payload.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "password_unchanged", "message": "New password must differ from current password"},
        )

    current_user.password_hash = hash_password(payload.new_password)
    current_user.must_change_password = False
    db.add(current_user)
    db.commit()

    return ChangePasswordResponse(
        status="ok",
        message="Password updated successfully.",
    )
