from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class InterviewStartRequest(BaseModel):
    category: str = Field(
        pattern="^(HR|Technical|Coding|Behavioral|Managerial|Company-specific)$"
    )
    company_name: Optional[str] = Field(default=None, max_length=160)
    mode: str = Field(default="text", pattern="^(text|voice)$")
    question_count: int = Field(default=5, ge=3, le=10)


class InterviewAnswerRequest(BaseModel):
    question_index: int = Field(ge=0)
    answer_text: str = Field(min_length=2, max_length=5000)


class MockInterviewOut(BaseModel):
    id: str
    category: str
    company_name: Optional[str]
    mode: str
    status: str
    questions: List[Dict[str, Any]]
    answers: List[Dict[str, Any]]
    total_score: Optional[float]
    communication_score: Optional[float]
    technical_score: Optional[float]
    clarity_score: Optional[float]
    report: Dict[str, Any]
    created_at: datetime
    completed_at: Optional[datetime]

    model_config = {"from_attributes": True}

