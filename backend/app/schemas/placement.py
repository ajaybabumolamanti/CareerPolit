from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class PlacementStartRequest(BaseModel):
    company_slug: Optional[str] = None
    mode: str = Field(default="full_simulation", pattern="^(single_round|full_simulation)$")
    round_number: int = Field(default=1, ge=1, le=8)


class PlacementRoundSubmitRequest(BaseModel):
    round_number: int = Field(ge=1, le=8)
    responses: List[Dict[str, Any]]


class PlacementAttemptOut(BaseModel):
    id: str
    company_id: Optional[str]
    company_name: str
    mode: str
    current_round: int
    rounds_config: List[Dict[str, Any]]
    round_results: Dict[str, Any]
    overall_score: Optional[float]
    status: str
    started_at: datetime
    completed_at: Optional[datetime]

    model_config = {"from_attributes": True}


class QuestionOut(BaseModel):
    id: str
    company_id: Optional[str]
    year: Optional[int]
    round_type: str
    topic: str
    difficulty: str
    question_text: str
    options: List[str]
    correct_answer: str
    explanation: str
    source_tier: str
    source_attribution: str
    is_verified: bool

    model_config = {"from_attributes": True}


class RoundConfigItem(BaseModel):
    round_number: int = Field(ge=1, le=10)
    round_type: str = Field(min_length=2, max_length=64)
    title: str = Field(min_length=2, max_length=120)
    duration_minutes: int = Field(ge=5, le=180)
    question_count: int = Field(ge=1, le=50)
    description: str = Field(default="", max_length=500)


class CompanyRoundsUpdateRequest(BaseModel):
    rounds: List[RoundConfigItem] = Field(min_length=1, max_length=10)


class PracticeTestSubmitRequest(BaseModel):
    answers: Dict[str, str]

