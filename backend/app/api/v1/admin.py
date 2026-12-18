from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import require_admin
from app.models.coding import CodingSubmission
from app.models.company import Company, CompanyRoundConfig
from app.models.interview import MockInterview
from app.models.job import Application, Job
from app.models.notification import ActivityLog, AggregationLog
from app.models.placement import QuestionBank
from app.models.resume import Resume
from app.models.user import User
from app.schemas.admin import (
    ManualJobCreateRequest,
    ModerateJobRequest,
    QuestionCreateRequest,
    UserModerationRequest,
)
from app.schemas.auth import UserOut
from app.schemas.jobs import JobOut
from app.schemas.placement import CompanyRoundsUpdateRequest, QuestionOut
from app.services.ai_service import is_llm_configured
from app.services.fraud_service import analyze_job_for_fraud
from app.services.job_aggregator import run_job_aggregation
from app.services.job_classifier import (
    classify_job,
    compute_dedup_hash,
    compute_url_hash,
    detect_is_paid,
    infer_company_logo_url,
    normalize_application_url,
    parse_india_location,
)
from app.services.matching_service import extract_skills_from_text
from app.services.notification_service import log_activity

router = APIRouter(prefix="/admin", tags=["Admin Control Center"])
settings = get_settings()


@router.get("/analytics")
def platform_analytics(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    return {
        "total_users": db.query(User).count(),
        "verified_users": db.query(User).filter(User.is_verified.is_(True)).count(),
        "total_jobs": db.query(Job).count(),
        "verified_jobs": db.query(Job).filter(Job.verification_status == "verified", Job.is_approved.is_(True)).count(),
        "flagged_or_unverified_jobs": db.query(Job).filter(
            (Job.verification_status.in_(["flagged", "unverified"])) | (Job.is_approved.is_(False))
        ).count(),
        "expired_jobs": db.query(Job).filter(Job.verification_status == "expired").count(),
        "total_companies": db.query(Company).count(),
        "total_questions": db.query(QuestionBank).count(),
        "total_resumes": db.query(Resume).count(),
        "total_mock_interviews": db.query(MockInterview).count(),
        "total_coding_submissions": db.query(CodingSubmission).count(),
        "total_applications": db.query(Application).count(),
    }


@router.get("/users")
def list_users(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [UserOut.model_validate(u) for u in users]


@router.patch("/users/{user_id}", response_model=UserOut)
def moderate_user(
    user_id: str,
    payload: UserModerationRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if payload.is_active is not None:
        target.is_active = payload.is_active
    if payload.role is not None:
        target.role = payload.role
    db.commit()
    db.refresh(target)
    log_activity(db, admin.id, "admin_user_updated", f"Updated user {target.email}")
    return UserOut.model_validate(target)


@router.get("/jobs/review")
def jobs_review_queue(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    rows = (
        db.query(Job)
        .filter((Job.verification_status.in_(["flagged", "unverified"])) | (Job.is_approved.is_(False)))
        .order_by(Job.created_at.desc())
        .all()
    )
    return [JobOut.model_validate(r) for r in rows]


@router.patch("/jobs/{job_id}/moderate", response_model=JobOut)
def moderate_job(
    job_id: str,
    payload: ModerateJobRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    job.is_approved = payload.is_approved
    job.verification_status = payload.verification_status
    job.is_active = bool(payload.is_approved and payload.verification_status != "expired")
    job.last_verified_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(job)
    log_activity(db, admin.id, "admin_job_moderated", f"{job.title} -> {payload.verification_status} (approved={payload.is_approved})")
    return JobOut.model_validate(job)


@router.post("/jobs/manual", response_model=JobOut, status_code=201)
def create_manual_job(
    payload: ManualJobCreateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    url_str = normalize_application_url(str(payload.official_url)) or str(payload.official_url)
    dedup_hash = compute_dedup_hash(payload.company_name, payload.title, url_str)
    url_hash = compute_url_hash(url_str)
    if db.query(Job).filter((Job.dedup_hash == dedup_hash) | (Job.url_hash == url_hash)).first():
        raise HTTPException(status_code=409, detail="Duplicate job posting already exists.")

    fraud_score, fraud_flags = analyze_job_for_fraud(
        payload.company_name, payload.title, payload.description, url_str, payload.salary_or_stipend
    )
    skills = payload.required_skills or extract_skills_from_text(f"{payload.title} {payload.description}")
    comp = db.query(Company).filter(Company.name.ilike(f"%{payload.company_name}%")).first()
    loc_info = parse_india_location(payload.location, is_remote_hint=payload.is_remote)
    cls = classify_job(payload.title, payload.description, payload.job_type)
    is_approved = fraud_score < 0.45

    now = datetime.now(timezone.utc)
    job = Job(
        dedup_hash=dedup_hash,
        url_hash=url_hash,
        company_id=comp.id if comp else None,
        company_name=payload.company_name,
        company_logo_url=infer_company_logo_url(payload.company_name, url_str),
        title=payload.title,
        description=payload.description,
        required_skills=skills,
        education_qualification=payload.education_qualification,
        experience_level=payload.experience_level,
        experience_years=payload.experience_years,
        salary_or_stipend=payload.salary_or_stipend,
        location=loc_info["location"],
        state=payload.state or loc_info["state"],
        city=payload.city or loc_info["city"],
        work_mode=payload.work_mode or loc_info["work_mode"],
        is_remote=payload.is_remote or loc_info["is_remote"],
        job_type=payload.job_type,
        job_category=payload.job_category or cls["job_category"],
        internship_category=payload.internship_category or cls["internship_category"],
        is_paid=payload.is_paid if payload.is_paid is not None else detect_is_paid(payload.salary_or_stipend, payload.description, payload.job_type),
        duration=payload.duration,
        deadline=payload.deadline,
        official_url=url_str,
        source_platform=payload.source_platform,
        posted_at=now,
        last_verified_at=now,
        verification_status="flagged" if fraud_score >= 0.45 else "verified",
        fraud_score=fraud_score,
        fraud_flags=fraud_flags,
        is_approved=is_approved,
        is_active=is_approved,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    log_activity(db, admin.id, "admin_manual_job_added", f"Added {job.title} at {job.company_name}")
    return JobOut.model_validate(job)


@router.post("/aggregator/run")
def trigger_aggregator(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    logs = run_job_aggregation(db)
    log_activity(db, admin.id, "admin_aggregator_triggered", f"Ran aggregation across {len(logs)} sources")
    return [
        {
            "id": l.id,
            "source_name": l.source_name,
            "status": l.status,
            "jobs_fetched": l.jobs_fetched,
            "jobs_added": l.jobs_added,
            "jobs_updated": l.jobs_updated,
            "jobs_expired": l.jobs_expired,
            "jobs_flagged": l.jobs_flagged,
            "error_message": l.error_message,
            "finished_at": l.finished_at.isoformat(),
        }
        for l in logs
    ]


@router.get("/aggregator/logs")
def get_aggregator_logs(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    logs = db.query(AggregationLog).order_by(AggregationLog.finished_at.desc()).limit(30).all()
    return [
        {
            "id": l.id,
            "source_name": l.source_name,
            "status": l.status,
            "jobs_fetched": l.jobs_fetched,
            "jobs_added": l.jobs_added,
            "jobs_updated": l.jobs_updated,
            "jobs_expired": l.jobs_expired,
            "jobs_flagged": l.jobs_flagged,
            "error_message": l.error_message,
            "started_at": l.started_at.isoformat(),
            "finished_at": l.finished_at.isoformat(),
        }
        for l in logs
    ]


@router.put("/companies/{company_id}/rounds")
def update_company_rounds(
    company_id: str,
    payload: CompanyRoundsUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    company = db.get(Company, company_id)
    if not company:
        raise HTTPException(status_code=404, detail="Company not found.")
    cfg = db.query(CompanyRoundConfig).filter(CompanyRoundConfig.company_id == company.id).first()
    serialized = [r.model_dump() for r in payload.rounds]
    if cfg:
        cfg.rounds = serialized
        cfg.updated_by = admin.id
    else:
        cfg = CompanyRoundConfig(company_id=company.id, rounds=serialized, updated_by=admin.id)
        db.add(cfg)
    db.commit()
    log_activity(db, admin.id, "admin_rounds_updated", f"Updated placement rounds for {company.name}")
    return {"company_id": company.id, "company_name": company.name, "rounds": serialized}


@router.post("/questions", response_model=QuestionOut, status_code=201)
def add_question(
    payload: QuestionCreateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    comp_id = None
    if payload.company_slug:
        comp = db.query(Company).filter(Company.slug == payload.company_slug).first()
        if not comp:
            raise HTTPException(status_code=404, detail="Company slug not found.")
        comp_id = comp.id
    q = QuestionBank(
        company_id=comp_id,
        year=payload.year,
        round_type=payload.round_type,
        topic=payload.topic,
        difficulty=payload.difficulty,
        question_text=payload.question_text,
        options=payload.options,
        correct_answer=payload.correct_answer,
        explanation=payload.explanation,
        source_tier=payload.source_tier,
        source_attribution=payload.source_attribution,
        is_verified=True,
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    log_activity(db, admin.id, "admin_question_added", f"Added {q.round_type} question ({q.source_tier})")
    return QuestionOut.model_validate(q)


@router.get("/api-status")
def api_status(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    recent_errors = (
        db.query(AggregationLog)
        .filter(AggregationLog.status == "failed")
        .order_by(AggregationLog.finished_at.desc())
        .limit(10)
        .all()
    )
    recent_activity = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(20).all()
    return {
        "database_connected": True,
        "database_backend": "postgresql" if "postgres" in settings.DATABASE_URL else "sqlite_local",
        "llm_configured": is_llm_configured(),
        "llm_model": settings.LLM_MODEL if is_llm_configured() else "deterministic_fallback",
        "google_oauth_configured": bool(settings.GOOGLE_CLIENT_ID),
        "smtp_configured": bool(settings.SMTP_HOST and settings.SMTP_USER),
        "code_sandbox_url": settings.CODE_EXECUTION_API_URL or "unconfigured",
        "scheduler_enabled": settings.ENABLE_SCHEDULER,
        "aggregation_interval_hours": settings.JOB_AGGREGATION_INTERVAL_HOURS,
        "job_integrations": {
            "greenhouse_official_boards": "active (public JSON API)",
            "lever_official_boards": "active (public JSON API)",
            "ashby_official_boards": "active (public JSON API)",
            "smartrecruiters_india_boards": "active (public JSON API)",
            "jobicy_india_apac": "active (public JSON API)",
            "remotive_remote": "active (public JSON API)",
            "arbeitnow": "active (public JSON API)",
            "remoteok": "active (public JSON API)",
            "adzuna_india": "active" if (settings.ADZUNA_APP_ID and settings.ADZUNA_APP_KEY) else "requires ADZUNA_APP_ID & ADZUNA_APP_KEY",
            "jsearch_linkedin_indeed": "active" if settings.JSEARCH_RAPIDAPI_KEY else "requires JSEARCH_RAPIDAPI_KEY",
            "jooble_india": "active" if settings.JOOBLE_API_KEY else "requires JOOBLE_API_KEY",
            "linkedin_partner_api": "requires official LinkedIn Partner API credentials",
            "indeed_partner_api": "requires official Indeed Partner API credentials",
            "internshala_wellfound_unstop": "requires official partner feed/API authorization (no unauthorized scraping)",
        },
        "recent_aggregation_errors": [
            {"source": e.source_name, "error": e.error_message, "at": e.finished_at.isoformat()}
            for e in recent_errors
        ],
        "recent_activity": [
            {"action": a.action, "details": a.details, "at": a.created_at.isoformat()}
            for a in recent_activity
        ],
    }

