from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.coding import CodingSubmission
from app.models.interview import MockInterview
from app.models.job import Application, Job
from app.models.notification import ActivityLog, AggregationLog, Notification
from app.models.placement import PlacementAttempt
from app.models.resume import ResumeAnalysis
from app.models.user import User
from app.schemas.jobs import JobOut
from app.services.career_service import compute_skill_gap
from app.services.internship_service import get_recommended_internships
from app.services.matching_service import compute_job_match

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    cutoff_24h = now - timedelta(hours=24)
    cutoff_7d = now - timedelta(days=7)

    active_jobs_q = db.query(Job).filter(
        Job.is_approved.is_(True),
        Job.is_active.is_(True),
        Job.verification_status.in_(["verified", "unverified"]),
    )
    all_active = active_jobs_q.all()

    total_available_jobs = sum(1 for j in all_active if j.job_type != "internship")
    total_internships = sum(1 for j in all_active if j.job_type == "internship")
    remote_opportunities = sum(1 for j in all_active if j.is_remote or j.work_mode == "remote")
    india_opportunities = sum(
        1 for j in all_active
        if (j.state and "remote" not in j.state.lower()) or "india" in (j.location or "").lower()
    )

    def _to_utc(dt):
        if not dt:
            return None
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)

    newly_added_24h = sum(
        1 for j in all_active
        if (_to_utc(j.created_at) and _to_utc(j.created_at) >= cutoff_24h)
        or (_to_utc(j.posted_at) and _to_utc(j.posted_at) >= cutoff_24h)
    )
    newly_added_7d = sum(
        1 for j in all_active
        if (_to_utc(j.created_at) and _to_utc(j.created_at) >= cutoff_7d)
        or (_to_utc(j.posted_at) and _to_utc(j.posted_at) >= cutoff_7d)
    )

    location_counter = Counter(
        (j.city or j.state or ("Remote" if j.is_remote else j.location))
        for j in all_active
        if (j.city or j.state or j.location)
    )
    category_counter = Counter(
        (j.internship_category if j.job_type == "internship" and j.internship_category else j.job_category)
        for j in all_active
        if (j.job_category or j.internship_category)
    )

    latest_agg = (
        db.query(AggregationLog)
        .filter(AggregationLog.status == "success")
        .order_by(AggregationLog.finished_at.desc())
        .first()
    )

    recently_updated_listings = (
        active_jobs_q.order_by(Job.last_verified_at.desc(), Job.updated_at.desc(), Job.created_at.desc())
        .limit(6)
        .all()
    )

    latest_internships = (
        active_jobs_q.filter(Job.job_type == "internship")
        .order_by(Job.posted_at.desc(), Job.created_at.desc())
        .limit(5)
        .all()
    )
    recent_jobs = (
        active_jobs_q.filter(Job.job_type != "internship")
        .order_by(Job.posted_at.desc(), Job.created_at.desc())
        .limit(12)
        .all()
    )

    recommended_jobs = []
    for job in recent_jobs:
        m = compute_job_match(db, current_user, job, persist=False)
        recommended_jobs.append(
            {
                "job": JobOut.model_validate(job).model_dump(),
                "match_score": m.match_score,
                "matching_skills": m.matching_skills,
                "missing_skills": m.missing_skills,
            }
        )
    recommended_jobs.sort(key=lambda x: x["match_score"], reverse=True)

    recommended_internships = [
        item.model_dump() for item in get_recommended_internships(db, current_user, limit=4)
    ]

    latest_resume_analysis = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == current_user.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .first()
    )

    now = datetime.now(timezone.utc)
    upcoming_deadlines = (
        active_jobs_q.filter(Job.deadline.isnot(None), Job.deadline >= now)
        .order_by(Job.deadline.asc())
        .limit(5)
        .all()
    )

    interviews = (
        db.query(MockInterview)
        .filter(MockInterview.user_id == current_user.id, MockInterview.status == "completed")
        .order_by(MockInterview.completed_at.desc())
        .limit(8)
        .all()
    )
    avg_interview_score = (
        round(sum(i.total_score or 0 for i in interviews) / len(interviews), 1)
        if interviews
        else None
    )

    coding_subs = (
        db.query(CodingSubmission)
        .filter(CodingSubmission.user_id == current_user.id)
        .order_by(CodingSubmission.created_at.desc())
        .limit(20)
        .all()
    )
    solved_challenges = len({s.challenge_id for s in coding_subs if s.status == "accepted"})

    recent_applications = (
        db.query(Application)
        .filter(Application.user_id == current_user.id)
        .order_by(Application.updated_at.desc())
        .limit(6)
        .all()
    )

    target_career = (current_user.profile.target_career if current_user.profile else "") or "Software Engineer"
    skill_gap = compute_skill_gap(db, current_user, target_career)

    unread_notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read.is_(False))
        .count()
    )
    recent_activity = (
        db.query(ActivityLog)
        .filter(ActivityLog.user_id == current_user.id)
        .order_by(ActivityLog.created_at.desc())
        .limit(8)
        .all()
    )
    placement_attempts = (
        db.query(PlacementAttempt)
        .filter(PlacementAttempt.user_id == current_user.id, PlacementAttempt.status == "completed")
        .order_by(PlacementAttempt.completed_at.desc())
        .limit(5)
        .all()
    )

    return {
        "metrics": {
            "total_available_jobs": total_available_jobs,
            "total_internships": total_internships,
            "total_active_opportunities": len(all_active),
            "newly_added_24h": newly_added_24h,
            "newly_added_7d": newly_added_7d,
            "remote_opportunities": remote_opportunities,
            "india_opportunities": india_opportunities,
            "last_aggregation_at": latest_agg.finished_at.isoformat() if latest_agg and latest_agg.finished_at else None,
            "resume_ats_score": latest_resume_analysis.ats_score if latest_resume_analysis else None,
            "resume_overall_score": latest_resume_analysis.overall_score if latest_resume_analysis else None,
            "avg_mock_interview_score": avg_interview_score,
            "mock_interviews_completed": len(interviews),
            "coding_challenges_solved": solved_challenges,
            "coding_total_submissions": len(coding_subs),
            "applications_count": len(recent_applications),
            "unread_notifications": unread_notifications,
            "skill_readiness_pct": skill_gap["readiness_pct"],
        },
        "opportunities_by_location": [
            {"location": loc, "count": cnt}
            for loc, cnt in location_counter.most_common(8)
        ],
        "opportunities_by_category": [
            {"category": cat, "count": cnt}
            for cat, cnt in category_counter.most_common(8)
        ],
        "recently_updated_listings": [JobOut.model_validate(j).model_dump() for j in recently_updated_listings],
        "latest_internships": [JobOut.model_validate(i).model_dump() for i in latest_internships],
        "recommended_jobs": recommended_jobs[:5],
        "recommended_internships": recommended_internships,
        "upcoming_deadlines": [JobOut.model_validate(j).model_dump() for j in upcoming_deadlines],
        "interview_trend": [
            {
                "label": f"{i.category} ({i.created_at.strftime('%b %d')})",
                "score": i.total_score or 0,
                "technical": i.technical_score or 0,
                "communication": i.communication_score or 0,
            }
            for i in reversed(interviews[:6])
        ],
        "placement_history": [
            {
                "company": p.company_name,
                "score": p.overall_score or 0,
                "mode": p.mode,
            }
            for p in placement_attempts
        ],
        "recently_applied": [
            {
                "id": a.id,
                "company_name": a.company_name,
                "role_title": a.role_title,
                "status": a.status,
                "updated_at": a.updated_at.isoformat(),
            }
            for a in recent_applications
        ],
        "skill_suggestions": skill_gap["learning_plan"][:4],
        "career_recommendations": {
            "target_career": target_career,
            "missing_skills": skill_gap["missing_skills"][:5],
            "readiness_pct": skill_gap["readiness_pct"],
        },
        "activity_feed": [
            {"action": act.action, "details": act.details, "created_at": act.created_at.isoformat()}
            for act in recent_activity
        ],
    }

