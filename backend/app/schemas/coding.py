from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class CodingExecuteRequest(BaseModel):
    challenge_slug: Optional[str] = None
    language: str = Field(min_length=1, max_length=32)
    source_code: str = Field(min_length=1, max_length=50000)
    stdin: str = Field(default="", max_length=10000)


class CodingSubmitRequest(BaseModel):
    challenge_slug: str = Field(min_length=1, max_length=120)
    language: str = Field(min_length=1, max_length=32)
    source_code: str = Field(min_length=1, max_length=50000)
    is_timed: bool = False


class CodingChallengeOut(BaseModel):
    id: str
    slug: str
    title: str
    difficulty: str
    topic: str
    description: str
    constraints: str
    supported_languages: List[str]
    starter_code: Dict[str, str]
    sample_tests: List[Dict[str, Any]]
    sql_schema: Optional[str]

    model_config = {"from_attributes": True}


class CodingSubmissionOut(BaseModel):
    id: str
    challenge_id: str
    language: str
    status: str
    passed_count: int
    total_count: int
    runtime_ms: int
    stdout: str
    stderr: str
    is_timed: bool
    created_at: datetime

    model_config = {"from_attributes": True}

