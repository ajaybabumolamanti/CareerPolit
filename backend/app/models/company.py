from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import DateTime, ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.user import new_uuid, utc_now


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    name: Mapped[str] = mapped_column(String(160), unique=True, index=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(160), unique=True, index=True, nullable=False)
    industry: Mapped[str] = mapped_column(String(120), default="Technology & Consulting", nullable=False)
    headquarters: Mapped[str] = mapped_column(String(160), default="Global", nullable=False)
    overview: Mapped[str] = mapped_column(Text, nullable=False)
    careers_url: Mapped[str] = mapped_column(String(500), nullable=False)
    api_source: Mapped[str] = mapped_column(String(120), default="official_careers_page", nullable=False)
    eligibility_criteria: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    recruitment_process: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    required_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    internship_programs: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    interview_experiences: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    prep_roadmap: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    logo_color: Mapped[str] = mapped_column(String(32), default="#3b82f6", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    round_config: Mapped[Optional["CompanyRoundConfig"]] = relationship(
        back_populates="company", uselist=False, cascade="all, delete-orphan"
    )


class CompanyRoundConfig(Base):
    __tablename__ = "company_round_configs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    company_id: Mapped[str] = mapped_column(String(36), ForeignKey("companies.id", ondelete="CASCADE"), unique=True, nullable=False)
    rounds: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    updated_by: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    company: Mapped["Company"] = relationship(back_populates="round_config")

