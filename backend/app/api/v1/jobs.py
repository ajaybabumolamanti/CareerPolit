from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.job import Job
from app.models.user import User
from app.schemas.jobs import FraudReportRequest, JobMatchOut, JobOut, RecommendedInternshipOut
from app.services.internship_service import get_recommended_internships
from app.services.job_aggregator import run_job_aggregation, verify_application_url
from app.services.matching_service import compute_job_match
from app.services.notification_service import log_activity

router = APIRouter(tags=["Jobs & Internships"])


@router.get("/cron/aggregate")
def cron_aggregate(db: Session = Depends(get_db)):
    logs = run_job_aggregation(db)
    return {"status": "completed", "sources": len(logs)}


@router.get("/jobs", response_model=List[JobOut])
def list_jobs(
    q: Optional[str] = None,
    experience: Optional[str] = Query(default=None, description="fresher | experienced"),
    job_type: Optional[str] = Query(default=None, description="full_time | part_time | internship | contract"),
    remote: Optional[bool] = None,
    company: Optional[str] = None,
    location: Optional[str] = None,
    skill: Optional[str] = None,
    recently_posted: bool = False,
    include_expired: bool = False,
    limit: int = Query(default=40, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(Job).filter(Job.is_approved.is_(True))
    if not include_expired:
        query = query.filter(Job.verification_status != "expired")
    if job_type:
        query = query.filter(Job.job_type == job_type)
    if remote is not None:
        query = query.filter(Job.is_remote.is_(remote))
    if company:
        query = query.filter(Job.company_name.ilike(f"%{company}%"))
    if location:
        query = query.filter(Job.location.ilike(f"%{location}%"))
    if experience:
        if experience.lower() == "fresher":
            query = query.filter(Job.experience_level.ilike("%fresher%"))
        elif experience.lower() == "experienced":
            query = query.filter(Job.experience_level.ilike("%experienced%"))
    if q:
        like = f"%{q}%"
        query = query.filter((Job.title.ilike(like)) | (Job.company_name.ilike(like)) | (Job.description.ilike(like)))

    query = query.order_by(Job.posted_at.desc() if recently_posted else Job.last_verified_at.desc(), Job.created_at.desc())
    rows = query.offset(offset).limit(limit * 2 if skill else limit).all()

    if skill:
        sl = skill.lower()
        rows = [
            r for r in rows
            if any(sl in s.lower() for s in (r.required_skills or [])) or sl in r.description.lower()
        ][:limit]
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
    from datetime import datetime, timezone

    status_str = verify_application_url(job.official_url)
    if job.verification_status != "flagged":
        job.verification_status = status_str
    job.last_verified_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(job)
    return {"job_id": job.id, "verification_status": job.verification_status, "last_verified_at": job.last_verified_at}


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
    db.commit()
    log_activity(db, current_user.id, "job_flagged", f"Flagged {job.title} at {job.company_name} for admin review")
    return {"message": "Listing flagged for manual admin verification.", "verification_status": job.verification_status}


@router.get("/internships", response_model=List[JobOut])
def list_internships(
    category: Optional[str] = None,
    remote: Optional[bool] = None,
    paid: Optional[bool] = None,
    q: Optional[str] = None,
    skill: Optional[str] = None,
    location: Optional[str] = None,
    company: Optional[str] = None,
    limit: int = Query(default=40, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(Job).filter(
        Job.job_type == "internship",
        Job.is_approved.is_(True),
        Job.verification_status != "expired",
    )
    if category:
        query = query.filter(Job.internship_category.ilike(f"%{category}%"))
    if remote is not None:
        query = query.filter(Job.is_remote.is_(remote))
    if paid is not None:
        query = query.filter(Job.is_paid.is_(paid))
    if location:
        query = query.filter(Job.location.ilike(f"%{location}%"))
    if company:
        query = query.filter(Job.company_name.ilike(f"%{company}%"))
    if q:
        like = f"%{q}%"
        query = query.filter((Job.title.ilike(like)) | (Job.company_name.ilike(like)) | (Job.description.ilike(like)))
    rows = query.order_by(Job.posted_at.desc(), Job.created_at.desc()).limit(limit * 2 if skill else limit).all()
    if skill:
        sl = skill.lower()
        rows = [r for r in rows if any(sl in s.lower() for s in (r.required_skills or [])) or sl in r.description.lower()][:limit]
    return [JobOut.model_validate(r) for r in rows]


@router.get("/internships/recommended", response_model=List[RecommendedInternshipOut])
def recommended_internships(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return get_recommended_internships(db, current_user)

