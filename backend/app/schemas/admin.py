from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field, HttpUrl


class ManualJobCreateRequest(BaseModel):
    company_name: str = Field(min_length=1, max_length=200)
    title: str = Field(min_length=2, max_length=300)
    description: str = Field(min_length=10, max_length=10000)
    required_skills: List[str] = Field(default_factory=list)
    education_qualification: str = Field(default="Bachelor's Degree or equivalent", max_length=255)
    experience_level: str = Field(default="Fresher / Entry Level", max_length=64)
    experience_years: str = Field(default="0-1 years", max_length=64)
    salary_or_stipend: str = Field(default="Not disclosed by employer", max_length=160)
    location: str = Field(default="Remote", max_length=200)
    state: Optional[str] = Field(default=None, max_length=120)
    city: Optional[str] = Field(default=None, max_length=120)
    work_mode: Optional[str] = Field(default=None, pattern="^(remote|hybrid|onsite)$")
    is_remote: bool = False
    job_type: str = Field(default="full_time", pattern="^(full_time|part_time|internship|contract)$")
    job_category: Optional[str] = Field(default=None, max_length=80)
    internship_category: Optional[str] = None
    is_paid: Optional[bool] = None
    duration: Optional[str] = None
    deadline: Optional[datetime] = None
    official_url: HttpUrl
    source_platform: str = Field(default="admin_verified_manual", max_length=120)


class ModerateJobRequest(BaseModel):
    is_approved: bool
    verification_status: str = Field(pattern="^(verified|unverified|expired|flagged)$")


class QuestionCreateRequest(BaseModel):
    company_slug: Optional[str] = None
    year: Optional[int] = Field(default=None, ge=2022, le=2026)
    round_type: str = Field(min_length=2, max_length=64)
    topic: str = Field(min_length=2, max_length=120)
    difficulty: str = Field(default="Medium", pattern="^(Easy|Medium|Hard)$")
    question_text: str = Field(min_length=5, max_length=4000)
    options: List[str] = Field(default_factory=list)
    correct_answer: str = Field(min_length=1, max_length=2000)
    explanation: str = Field(min_length=5, max_length=4000)
    source_tier: str = Field(
        default="official_sample",
        pattern="^(official_sample|verified_historical|community_reported)$",
    )
    source_attribution: str = Field(min_length=3, max_length=500)


class UserModerationRequest(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = Field(default=None, pattern="^(student|admin)$")

