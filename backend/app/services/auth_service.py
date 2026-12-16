from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    generate_secure_token,
    hash_password,
    verify_password,
)
from app.models.user import StudentProfile, User
from app.schemas.auth import AuthResponse, ProfileUpdateRequest, RegisterRequest, UserOut
from app.services.notification_service import create_notification, log_activity, send_email_if_configured

settings = get_settings()


def _build_auth_response(user: User, dev_token: Optional[str] = None) -> AuthResponse:
    return AuthResponse(
        access_token=create_access_token(
            user.id,
            user.role,
            extra={
                "email": user.email,
                "full_name": user.profile.full_name if user.profile else user.email.split("@")[0],
            },
        ),
        refresh_token=create_refresh_token(user.id, user.role),
        user=UserOut.model_validate(user),
        dev_verification_token=dev_token if settings.APP_ENV == "development" else None,
    )


def register_student(db: Session, payload: RegisterRequest) -> AuthResponse:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    verification_token = generate_secure_token(24)
    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        role="student",
        is_verified=False,
        verification_token=verification_token,
        is_active=True,
    )
    db.add(user)
    db.flush()

    profile = StudentProfile(
        user_id=user.id,
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip(),
        degree=payload.degree.strip(),
        branch=payload.branch.strip(),
        college_name=payload.college_name.strip(),
        graduation_year=payload.graduation_year,
        technical_skills=[s.strip() for s in payload.technical_skills if s.strip()],
        preferred_roles=[r.strip() for r in payload.preferred_roles if r.strip()],
        preferred_locations=[loc.strip() for loc in payload.preferred_locations if loc.strip()],
        experience_level=payload.experience_level.strip(),
        target_career=(payload.preferred_roles[0].strip() if payload.preferred_roles else "Software Engineer"),
    )
    db.add(profile)
    db.commit()
    db.refresh(user)

    verify_url = f"{settings.FRONTEND_URL}/auth/verify-email?token={verification_token}"
    send_email_if_configured(
        user.email,
        "Verify your JobSphere AI account",
        f"Welcome to JobSphere AI, {profile.full_name}!\n\nVerify your email: {verify_url}\nToken: {verification_token}",
    )
    create_notification(
        db,
        user.id,
        "account",
        "Welcome to JobSphere AI",
        "Complete your email verification and upload your resume to unlock personalized ATS & job matching.",
        "/resume",
    )
    log_activity(db, user.id, "user_registered", f"Registered {user.email}")
    return _build_auth_response(user, dev_token=verification_token)


def login_user(db: Session, email: str, password: str) -> AuthResponse:
    user = db.query(User).filter(User.email == email.lower()).first()
    if not user or not user.password_hash or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated by an administrator.",
        )
    log_activity(db, user.id, "user_login", f"Login from {user.email}")
    return _build_auth_response(user)


def google_authenticate(
    db: Session,
    id_token: Optional[str] = None,
    access_token: Optional[str] = None,
) -> AuthResponse:
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google authentication requires GOOGLE_CLIENT_ID to be configured on the server.",
        )
    if not id_token and not access_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either id_token or access_token must be provided.",
        )

    try:
        if id_token:
            resp = httpx.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": id_token},
                timeout=10.0,
            )
            if resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid Google ID token.",
                )
            data = resp.json()
            if data.get("aud") != settings.GOOGLE_CLIENT_ID:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google token audience mismatch.",
                )
        else:
            token_info_resp = httpx.get(
                "https://www.googleapis.com/oauth2/v3/tokeninfo",
                params={"access_token": access_token},
                timeout=10.0,
            )
            if token_info_resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid Google access token.",
                )
            token_info = token_info_resp.json()
            if token_info.get("aud") != settings.GOOGLE_CLIENT_ID and token_info.get("azp") != settings.GOOGLE_CLIENT_ID:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google access token client mismatch.",
                )
            user_resp = httpx.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
                timeout=10.0,
            )
            if user_resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Failed to fetch Google user profile.",
                )
            data = user_resp.json()
    except HTTPException:
        raise
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to verify Google token: {exc}",
        )

    email = (data.get("email") or "").lower()
    sub = data.get("sub")
    if not email or not sub:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incomplete Google profile.")

    user = db.query(User).filter((User.google_sub == sub) | (User.email == email)).first()
    if not user:
        user = User(
            email=email,
            google_sub=sub,
            role="student",
            is_verified=bool(data.get("email_verified") in (True, "true")),
            is_active=True,
        )
        db.add(user)
        db.flush()
        profile = StudentProfile(
            user_id=user.id,
            full_name=data.get("name") or email.split("@")[0],
            experience_level="Fresher",
        )
        db.add(profile)
        db.commit()
        db.refresh(user)
        create_notification(
            db,
            user.id,
            "account",
            "Welcome via Google Sign-In",
            "Complete your college, degree, and technical skills in Profile for higher-precision AI matching.",
            "/profile",
        )
    else:
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been deactivated by an administrator.",
            )
        if not user.google_sub:
            user.google_sub = sub
        user.is_verified = True
        db.commit()
        db.refresh(user)

    log_activity(db, user.id, "google_login", f"Google sign-in {user.email}")
    return _build_auth_response(user)


def verify_email_token(db: Session, token: str) -> User:
    user = db.query(User).filter(User.verification_token == token).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid verification token.")
    user.is_verified = True
    user.verification_token = None
    db.commit()
    db.refresh(user)
    log_activity(db, user.id, "email_verified", "Verified account email")
    return user


def initiate_password_reset(db: Session, email: str) -> Tuple[str, Optional[str]]:
    user = db.query(User).filter(User.email == email.lower()).first()
    if not user:
        return "If an account exists for that email, a reset link has been issued.", None
    token = generate_secure_token(24)
    user.reset_token = token
    user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
    db.commit()
    reset_url = f"{settings.FRONTEND_URL}/auth/forgot-password?token={token}"
    send_email_if_configured(
        user.email,
        "JobSphere AI Password Reset",
        f"Use this link within 30 minutes to reset your password: {reset_url}\nToken: {token}",
    )
    log_activity(db, user.id, "password_reset_requested", "Issued password reset token")
    return (
        "If an account exists for that email, password reset instructions have been sent.",
        token if settings.APP_ENV == "development" else None,
    )


def reset_password_with_token(db: Session, token: str, new_password: str) -> None:
    user = db.query(User).filter(User.reset_token == token).first()
    if not user or not user.reset_token_expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid password reset token.")
    expires_at = user.reset_token_expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password reset token has expired.")
    user.password_hash = hash_password(new_password)
    user.reset_token = None
    user.reset_token_expires_at = None
    db.commit()
    log_activity(db, user.id, "password_reset_completed", "Password updated via token")


def update_student_profile(db: Session, user: User, payload: ProfileUpdateRequest) -> User:
    profile = user.profile
    if not profile:
        profile = StudentProfile(user_id=user.id, full_name=user.email.split("@")[0])
        db.add(profile)
        db.flush()

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if isinstance(value, list):
            value = [v.strip() for v in value if isinstance(v, str) and v.strip()]
        setattr(profile, field, value)
    db.commit()
    db.refresh(user)
    log_activity(db, user.id, "profile_updated", "Updated student career profile")
    return user

