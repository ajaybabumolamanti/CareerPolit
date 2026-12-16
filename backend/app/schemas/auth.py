from datetime import datetime
from typing import Dict, List, Optional

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=200)
    phone: str = Field(min_length=6, max_length=32)
    degree: str = Field(min_length=2, max_length=120)
    branch: str = Field(min_length=2, max_length=120)
    college_name: str = Field(min_length=2, max_length=255)
    graduation_year: int = Field(ge=1995, le=2035)
    technical_skills: List[str] = Field(default_factory=list)
    preferred_roles: List[str] = Field(default_factory=list)
    preferred_locations: List[str] = Field(default_factory=list)
    experience_level: str = Field(default="Fresher", max_length=64)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class GoogleAuthRequest(BaseModel):
    id_token: Optional[str] = Field(default=None, min_length=10)
    access_token: Optional[str] = Field(default=None, min_length=10)


class VerifyEmailRequest(BaseModel):
    token: str = Field(min_length=8)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=8)
    new_password: str = Field(min_length=8, max_length=128)


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    phone: Optional[str] = Field(default=None, max_length=32)
    degree: Optional[str] = Field(default=None, max_length=120)
    branch: Optional[str] = Field(default=None, max_length=120)
    college_name: Optional[str] = Field(default=None, max_length=255)
    graduation_year: Optional[int] = Field(default=None, ge=1995, le=2035)
    technical_skills: Optional[List[str]] = None
    preferred_roles: Optional[List[str]] = None
    preferred_locations: Optional[List[str]] = None
    experience_level: Optional[str] = Field(default=None, max_length=64)
    target_career: Optional[str] = Field(default=None, max_length=120)
    bio: Optional[str] = Field(default=None, max_length=2000)
    linkedin_url: Optional[str] = Field(default=None, max_length=500)
    github_url: Optional[str] = Field(default=None, max_length=500)


class StudentProfileOut(BaseModel):
    full_name: str
    phone: str
    degree: str
    branch: str
    college_name: str
    graduation_year: int
    technical_skills: List[str]
    preferred_roles: List[str]
    preferred_locations: List[str]
    experience_level: str
    target_career: str
    bio: str
    linkedin_url: str
    github_url: str
    notification_prefs: Dict[str, bool]

    model_config = {"from_attributes": True}


class UserOut(BaseModel):
    id: str
    email: str
    role: str
    is_verified: bool
    is_active: bool
    created_at: datetime
    profile: Optional[StudentProfileOut] = None

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut
    dev_verification_token: Optional[str] = None

