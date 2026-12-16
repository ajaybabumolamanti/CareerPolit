from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.user import new_uuid, utc_now


class PlacementAttempt(Base):
    __tablename__ = "placement_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    company_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("companies.id", ondelete="SET NULL"), nullable=True)
    company_name: Mapped[str] = mapped_column(String(160), default="Standard 5-Round Track", nullable=False)
    mode: Mapped[str] = mapped_column(String(32), default="full_simulation", nullable=False)  # single_round | full_simulation
    current_round: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    rounds_config: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    round_results: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    overall_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="in_progress", nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class QuestionBank(Base):
    __tablename__ = "question_bank"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    company_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("companies.id", ondelete="CASCADE"), index=True, nullable=True)
    year: Mapped[Optional[int]] = mapped_column(Integer, index=True, nullable=True)  # 2022..2026
    round_type: Mapped[str] = mapped_column(String(64), index=True, nullable=False)  # aptitude | technical_assessment | technical_interview | managerial | hr | coding
    topic: Mapped[str] = mapped_column(String(120), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(24), default="Medium", nullable=False)
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    options: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    correct_answer: Mapped[str] = mapped_column(Text, nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    source_tier: Mapped[str] = mapped_column(String(48), default="official_sample", nullable=False)  # official_sample | verified_historical | community_reported
    source_attribution: Mapped[str] = mapped_column(String(500), nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

