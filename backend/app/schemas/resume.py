from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ResumeOut(BaseModel):
    id: str
    version_number: int
    title: str
    original_filename: str
    file_type: str
    raw_text: str
    parsed_data: Dict[str, Any]
    template_name: str
    is_active: bool
    parent_resume_id: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class ResumeIssue(BaseModel):
    id: str
    section: str
    problem: str
    suggestion: str
    priority: str


class ResumeAnalysisOut(BaseModel):
    id: str
    resume_id: str
    overall_score: float
    ats_score: float
    skills_score: float
    project_score: float
    experience_score: float
    education_analysis: Dict[str, Any]
    extracted_skills: List[str]
    missing_keywords: List[str]
    issues: List[Dict[str, Any]]
    proposed_resume_data: Dict[str, Any]
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ResumeDecisionRequest(BaseModel):
    analysis_id: str
    decision: str = Field(pattern="^(accept|reject)$")
    accepted_issue_ids: Optional[List[str]] = None
    template_name: Optional[str] = Field(default=None, max_length=64)


class ResumeEditRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=255)
    template_name: Optional[str] = Field(default=None, max_length=64)
    parsed_data: Optional[Dict[str, Any]] = None

