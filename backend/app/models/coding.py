from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.user import new_uuid, utc_now


class CodingChallenge(Base):
    __tablename__ = "coding_challenges"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(24), default="Easy", nullable=False)
    topic: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    constraints: Mapped[str] = mapped_column(Text, default="", nullable=False)
    supported_languages: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    starter_code: Mapped[Dict[str, str]] = mapped_column(JSON, default=dict, nullable=False)
    sample_tests: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    hidden_tests: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    sql_schema: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class CodingSubmission(Base):
    __tablename__ = "coding_submissions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    challenge_id: Mapped[str] = mapped_column(String(36), ForeignKey("coding_challenges.id", ondelete="CASCADE"), index=True, nullable=False)
    language: Mapped[str] = mapped_column(String(32), nullable=False)
    source_code: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)  # accepted | wrong_answer | runtime_error | sandbox_unavailable
    passed_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    runtime_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    stdout: Mapped[str] = mapped_column(Text, default="", nullable=False)
    stderr: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_timed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

