from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class JobOut(BaseModel):
    id: str
    external_id: Optional[str] = None
    company_id: Optional[str]
    company_name: str
    company_logo_url: Optional[str] = None
    title: str
    description: str
    required_skills: List[str]
    education_qualification: str
    experience_level: str
    experience_years: str
    salary_or_stipend: str
    location: str
    state: Optional[str] = None
    city: Optional[str] = None
    work_mode: str = "onsite"
    is_remote: bool
    job_type: str
    job_category: Optional[str] = None
    internship_category: Optional[str]
    is_paid: Optional[bool]
    duration: Optional[str]
    deadline: Optional[datetime]
    official_url: str
    source_platform: str
    posted_at: Optional[datetime]
    last_verified_at: datetime
    verification_status: str
    fraud_score: float
    fraud_flags: List[str]
    is_approved: bool
    is_active: bool = True

    model_config = {"from_attributes": True}


class JobMatchOut(BaseModel):
    job_id: str
    job_title: str
    company_name: str
    match_score: float
    matching_skills: List[str]
    missing_skills: List[str]
    explanation: str
    recommendations: List[str]
    disclaimer: str = (
        "This compatibility score reflects overlap between your profile/resume and listed "
        "requirements; it is not a guarantee of shortlisting or selection."
    )


class RecommendedInternshipOut(BaseModel):
    internship: JobOut
    match_score: float
    why_recommended: str
    matching_skills: List[str]
    missing_skills: List[str]


class FraudReportRequest(BaseModel):
    reason: str = Field(min_length=5, max_length=500)


class ApplicationCreate(BaseModel):
    job_id: Optional[str] = None
    company_name: str = Field(min_length=1, max_length=200)
    role_title: str = Field(min_length=1, max_length=300)
    job_url: str = Field(default="", max_length=1000)
    status: str = Field(default="Interested", max_length=48)
    applied_date: Optional[datetime] = None
    interview_date: Optional[datetime] = None
    reminder_at: Optional[datetime] = None
    notes: str = Field(default="", max_length=3000)


class ApplicationUpdate(BaseModel):
    status: Optional[str] = Field(default=None, max_length=48)
    applied_date: Optional[datetime] = None
    interview_date: Optional[datetime] = None
    reminder_at: Optional[datetime] = None
    notes: Optional[str] = Field(default=None, max_length=3000)


class ApplicationOut(BaseModel):
    id: str
    job_id: Optional[str]
    company_name: str
    role_title: str
    job_url: str
    status: str
    applied_date: Optional[datetime]
    interview_date: Optional[datetime]
    reminder_at: Optional[datetime]
    notes: str
    updated_at: datetime

    model_config = {"from_attributes": True}

