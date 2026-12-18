from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.user import new_uuid, utc_now


class Job(Base):
    __tablename__ = "jobs"
    __table_args__ = (
        Index("ix_jobs_job_type_status", "job_type", "verification_status"),
        Index("ix_jobs_company_name", "company_name"),
        Index("ix_jobs_active_type", "is_active", "job_type"),
        Index("ix_jobs_state_city", "state", "city"),
        Index("ix_jobs_work_mode", "work_mode"),
        Index("ix_jobs_category", "job_category"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    external_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    dedup_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    url_hash: Mapped[Optional[str]] = mapped_column(String(64), index=True, nullable=True)
    company_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("companies.id", ondelete="SET NULL"), nullable=True)
    company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    company_logo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    required_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    education_qualification: Mapped[str] = mapped_column(String(255), default="Not specified by source", nullable=False)
    experience_level: Mapped[str] = mapped_column(String(64), default="Fresher / Entry Level", nullable=False)
    experience_years: Mapped[str] = mapped_column(String(64), default="Not specified", nullable=False)
    salary_or_stipend: Mapped[str] = mapped_column(String(160), default="Not disclosed by employer", nullable=False)
    location: Mapped[str] = mapped_column(String(200), default="Remote / Global", nullable=False)
    state: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    work_mode: Mapped[str] = mapped_column(String(24), default="onsite", nullable=False)  # remote | hybrid | onsite
    is_remote: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    job_type: Mapped[str] = mapped_column(String(32), default="full_time", nullable=False)  # full_time | part_time | internship | contract
    job_category: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    internship_category: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    is_paid: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    duration: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    deadline: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    official_url: Mapped[str] = mapped_column(String(1000), nullable=False)
    source_platform: Mapped[str] = mapped_column(String(120), nullable=False)
    posted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(32), default="verified", nullable=False)  # verified | unverified | expired | flagged
    fraud_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    fraud_flags: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    is_approved: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=True)


class JobMatch(Base):
    __tablename__ = "job_matches"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    job_id: Mapped[str] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), index=True, nullable=False)
    match_score: Mapped[float] = mapped_column(Float, nullable=False)
    matching_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    missing_skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    recommendations: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class Application(Base):
    __tablename__ = "applications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    job_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True)
    company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    role_title: Mapped[str] = mapped_column(String(300), nullable=False)
    job_url: Mapped[str] = mapped_column(String(1000), default="", nullable=False)
    status: Mapped[str] = mapped_column(String(48), default="Interested", nullable=False)
    applied_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    interview_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    reminder_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=True)

