from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.job import Job
from app.models.notification import AggregationLog
from app.models.user import User
from app.schemas.jobs import FraudReportRequest, JobMatchOut, JobOut, RecommendedInternshipOut
from app.services.internship_service import get_recommended_internships
from app.services.job_aggregator import run_job_aggregation, verify_application_url
from app.services.matching_service import compute_job_match
from app.services.notification_service import log_activity

router = APIRouter(tags=["Jobs & Internships"])
settings = get_settings()


def _apply_job_filters(
    query,
    *,
    q: Optional[str] = None,
    experience: Optional[str] = None,
    job_type: Optional[str] = None,
    work_mode: Optional[str] = None,
    remote: Optional[bool] = None,
    company: Optional[str] = None,
    location: Optional[str] = None,
    state: Optional[str] = None,
    city: Optional[str] = None,
    category: Optional[str] = None,
    paid: Optional[bool] = None,
    has_salary: Optional[bool] = None,
    india_only: Optional[bool] = None,
    recently_posted: bool = False,
    include_expired: bool = False,
):
    query = query.filter(Job.is_approved.is_(True))
    if not include_expired:
        query = query.filter(Job.is_active.is_(True), Job.verification_status != "expired")
    if job_type:
        query = query.filter(Job.job_type == job_type)
    if work_mode:
        query = query.filter(Job.work_mode == work_mode.lower())
    elif remote is not None:
        query = query.filter(Job.is_remote.is_(remote))
    if company:
        query = query.filter(Job.company_name.ilike(f"%{company.strip()}%"))
    if state:
        query = query.filter(Job.state.ilike(f"%{state.strip()}%"))
    if city:
        query = query.filter((Job.city.ilike(f"%{city.strip()}%")) | (Job.location.ilike(f"%{city.strip()}%")))
    if location:
        loc_like = f"%{location.strip()}%"
        query = query.filter(
            (Job.location.ilike(loc_like)) | (Job.city.ilike(loc_like)) | (Job.state.ilike(loc_like))
        )
    if category:
        cat_like = f"%{category.strip()}%"
        query = query.filter(
            (Job.job_category.ilike(cat_like)) | (Job.internship_category.ilike(cat_like))
        )
    if paid is not None:
        query = query.filter(Job.is_paid.is_(paid))
    if has_salary:
        query = query.filter(
            Job.salary_or_stipend.isnot(None),
            ~Job.salary_or_stipend.ilike("%not disclosed%"),
        )
    if india_only:
        query = query.filter(
            (Job.state.isnot(None)) | (Job.location.ilike("%india%"))
        )
    if experience:
        exp = experience.lower().strip()
        if exp == "fresher":
            query = query.filter(Job.experience_level.ilike("%fresher%"))
        elif exp == "mid":
            query = query.filter(Job.experience_level.ilike("%mid%"))
        elif exp == "experienced":
            query = query.filter(Job.experience_level.ilike("%experienced%"))
    if q:
        like = f"%{q.strip()}%"
        query = query.filter(
            (Job.title.ilike(like))
            | (Job.company_name.ilike(like))
            | (Job.description.ilike(like))
            | (Job.location.ilike(like))
            | (Job.job_category.ilike(like))
        )

    order_cols = (
        (Job.posted_at.desc(), Job.last_verified_at.desc(), Job.created_at.desc())
        if recently_posted
        else (Job.last_verified_at.desc(), Job.posted_at.desc(), Job.created_at.desc())
    )
    return query.order_by(*order_cols)


def _filter_by_skill_and_paginate(rows: List[Job], skill: Optional[str], offset: int, limit: int) -> tuple[List[Job], int]:
    if skill:
        sl = skill.strip().lower()
        filtered = [
            r for r in rows
            if any(sl in s.lower() for s in (r.required_skills or []))
            or sl in r.title.lower()
            or sl in r.description.lower()
        ]
        return filtered[offset : offset + limit], len(filtered)
    return rows, len(rows)


@router.get("/cron/aggregate")
def cron_aggregate(
    verify_batch: int = Query(default=15, ge=0, le=100),
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    if settings.CRON_SECRET and authorization != f"Bearer {settings.CRON_SECRET}":
        raise HTTPException(status_code=401, detail="Invalid cron authorization.")
    logs = run_job_aggregation(db, verify_links_batch=verify_batch)
    return {
        "status": "completed",
        "sources": len(logs),
        "summary": [
            {
                "source": l.source_name,
                "status": l.status,
                "fetched": l.jobs_fetched,
                "added": l.jobs_added,
                "updated": l.jobs_updated,
                "expired": l.jobs_expired,
            }
            for l in logs
        ],
    }


@router.get("/jobs/scheduler-status")
def scheduler_status(db: Session = Depends(get_db)):
    latest_success = (
        db.query(AggregationLog)
        .filter(AggregationLog.status == "success")
        .order_by(AggregationLog.finished_at.desc())
        .first()
    )
    last_at = latest_success.finished_at if latest_success else None
    if last_at and last_at.tzinfo is None:
        last_at = last_at.replace(tzinfo=timezone.utc)
    interval_hours = settings.JOB_AGGREGATION_INTERVAL_HOURS
    next_at = (last_at + timedelta(hours=interval_hours)) if last_at else None
    return {
        "scheduler_enabled": settings.ENABLE_SCHEDULER,
        "interval_hours": interval_hours,
        "last_successful_update": last_at.isoformat() if last_at else None,
        "next_scheduled_update": next_at.isoformat() if next_at else None,
    }


@router.get("/jobs/meta")
def jobs_filter_metadata(db: Session = Depends(get_db)):
    active_jobs = db.query(Job).filter(
        Job.is_approved.is_(True),
        Job.is_active.is_(True),
        Job.verification_status != "expired",
    ).all()

    state_counts = Counter(j.state for j in active_jobs if j.state)
    city_counts = Counter(j.city for j in active_jobs if j.city)
    cat_counts = Counter(j.job_category for j in active_jobs if j.job_category)
    intern_cat_counts = Counter(
        j.internship_category for j in active_jobs if j.job_type == "internship" and j.internship_category
    )
    company_counts = Counter(j.company_name for j in active_jobs if j.company_name)
    source_counts = Counter(j.source_platform for j in active_jobs if j.source_platform)

    return {
        "total_active_jobs": sum(1 for j in active_jobs if j.job_type != "internship"),
        "total_active_internships": sum(1 for j in active_jobs if j.job_type == "internship"),
        "remote_count": sum(1 for j in active_jobs if j.work_mode == "remote" or j.is_remote),
        "hybrid_count": sum(1 for j in active_jobs if j.work_mode == "hybrid"),
        "onsite_count": sum(1 for j in active_jobs if j.work_mode == "onsite"),
        "states": [{"name": k, "count": v} for k, v in state_counts.most_common()],
        "cities": [{"name": k, "count": v} for k, v in city_counts.most_common(40)],
        "categories": [{"name": k, "count": v} for k, v in cat_counts.most_common()],
        "internship_categories": [{"name": k, "count": v} for k, v in intern_cat_counts.most_common()],
        "companies": [{"name": k, "count": v} for k, v in company_counts.most_common(50)],
        "sources": [{"name": k, "count": v} for k, v in source_counts.most_common()],
    }


@router.get("/jobs", response_model=List[JobOut])
def list_jobs(
    response: Response,
    q: Optional[str] = None,
    experience: Optional[str] = Query(default=None, description="fresher | mid | experienced"),
    job_type: Optional[str] = Query(default=None, description="full_time | part_time | internship | contract"),
    work_mode: Optional[str] = Query(default=None, description="remote | hybrid | onsite"),
    remote: Optional[bool] = None,
    company: Optional[str] = None,
    location: Optional[str] = None,
    state: Optional[str] = None,
    city: Optional[str] = None,
    category: Optional[str] = None,
    skill: Optional[str] = None,
    paid: Optional[bool] = None,
    has_salary: Optional[bool] = None,
    india_only: Optional[bool] = None,
    recently_posted: bool = False,
    include_expired: bool = False,
    limit: int = Query(default=40, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = _apply_job_filters(
        db.query(Job),
        q=q,
        experience=experience,
        job_type=job_type,
        work_mode=work_mode,
        remote=remote,
        company=company,
        location=location,
        state=state,
        city=city,
        category=category,
        paid=paid,
        has_salary=has_salary,
        india_only=india_only,
        recently_posted=recently_posted,
        include_expired=include_expired,
    )

    if skill:
        all_rows = query.all()
        rows, total = _filter_by_skill_and_paginate(all_rows, skill, offset, limit)
    else:
        total = query.count()
        rows = query.offset(offset).limit(limit).all()

    response.headers["X-Total-Count"] = str(total)
    return [JobOut.model_validate(r) for r in rows]


@router.get("/jobs/{job_id}", response_model=JobOut)
def get_job(job_id: str, db: Session = Depends(get_db)):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job listing not found.")
    return JobOut.model_validate(job)


@router.get("/jobs/{job_id}/match", response_model=JobMatchOut)
def match_job(job_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job listing not found.")
    m = compute_job_match(db, current_user, job, persist=True)
    return JobMatchOut(
        job_id=job.id,
        job_title=job.title,
        company_name=job.company_name,
        match_score=m.match_score,
        matching_skills=m.matching_skills,
        missing_skills=m.missing_skills,
        explanation=m.explanation,
        recommendations=m.recommendations,
    )


@router.post("/jobs/{job_id}/verify-link")
def verify_job_link(job_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job listing not found.")

    status_str = verify_application_url(job.official_url)
    if job.verification_status != "flagged":
        job.verification_status = status_str
        job.is_active = status_str != "expired"
    job.last_verified_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(job)
    return {
        "job_id": job.id,
        "verification_status": job.verification_status,
        "is_active": job.is_active,
        "last_verified_at": job.last_verified_at,
    }


@router.post("/jobs/{job_id}/report")
def report_suspicious_job(
    job_id: str,
    payload: FraudReportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job listing not found.")
    flags = list(job.fraud_flags or [])
    flags.append(f"User report ({current_user.email}): {payload.reason}")
    job.fraud_flags = flags
    job.fraud_score = min(1.0, round(max(job.fraud_score, 0.5), 2))
    job.verification_status = "flagged"
    job.is_active = False
    db.commit()
    log_activity(db, current_user.id, "job_flagged", f"Flagged {job.title} at {job.company_name} for admin review")
    return {"message": "Listing flagged for manual admin verification.", "verification_status": job.verification_status}


@router.get("/internships", response_model=List[JobOut])
def list_internships(
    response: Response,
    category: Optional[str] = None,
    work_mode: Optional[str] = Query(default=None, description="remote | hybrid | onsite"),
    remote: Optional[bool] = None,
    paid: Optional[bool] = None,
    has_salary: Optional[bool] = None,
    q: Optional[str] = None,
    skill: Optional[str] = None,
    location: Optional[str] = None,
    state: Optional[str] = None,
    city: Optional[str] = None,
    company: Optional[str] = None,
    experience: Optional[str] = None,
    india_only: Optional[bool] = None,
    recently_posted: bool = True,
    limit: int = Query(default=60, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = _apply_job_filters(
        db.query(Job),
        q=q,
        experience=experience,
        job_type="internship",
        work_mode=work_mode,
        remote=remote,
        company=company,
        location=location,
        state=state,
        city=city,
        category=category,
        paid=paid,
        has_salary=has_salary,
        india_only=india_only,
        recently_posted=recently_posted,
        include_expired=False,
    )

    if skill:
        all_rows = query.all()
        rows, total = _filter_by_skill_and_paginate(all_rows, skill, offset, limit)
    else:
        total = query.count()
        rows = query.offset(offset).limit(limit).all()

    response.headers["X-Total-Count"] = str(total)
    return [JobOut.model_validate(r) for r in rows]


@router.get("/internships/recommended", response_model=List[RecommendedInternshipOut])
def recommended_internships(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return get_recommended_internships(db, current_user)
