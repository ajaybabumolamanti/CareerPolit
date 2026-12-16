from datetime import datetime
from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class CareerChatRequest(BaseModel):
    session_id: str = Field(default="default", max_length=64)
    message: str = Field(min_length=1, max_length=4000)


class SkillGapRequest(BaseModel):
    target_role: str = Field(min_length=2, max_length=120)


class RoadmapGenerateRequest(BaseModel):
    target_role: str = Field(min_length=2, max_length=120)


class NotificationPrefsRequest(BaseModel):
    email_jobs: bool = True
    email_deadlines: bool = True
    in_app_matches: bool = True
    in_app_interviews: bool = True
    in_app_resume: bool = True


class NotificationOut(BaseModel):
    id: str
    category: str
    title: str
    message: str
    link: str
    is_read: bool
    email_sent: bool
    created_at: datetime

    model_config = {"from_attributes": True}

