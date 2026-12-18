from typing import List

from sqlalchemy.orm import Session

from app.models.job import Job
from app.models.user import User
from app.schemas.jobs import JobOut, RecommendedInternshipOut
from app.services.matching_service import compute_job_match


def get_recommended_internships(db: Session, user: User, limit: int = 12) -> List[RecommendedInternshipOut]:
    internships = (
        db.query(Job)
        .filter(
            Job.job_type == "internship",
            Job.is_approved.is_(True),
            Job.is_active.is_(True),
            Job.verification_status.in_(["verified", "unverified"]),
        )
        .order_by(Job.posted_at.desc(), Job.created_at.desc())
        .limit(80)
        .all()
    )
    scored: List[RecommendedInternshipOut] = []
    for intern in internships:
        match = compute_job_match(db, user, intern, persist=False)
        why = (
            f"Recommended for your {user.profile.experience_level if user.profile else 'student'} profile: "
            f"{match.explanation}"
        )
        scored.append(
            RecommendedInternshipOut(
                internship=JobOut.model_validate(intern),
                match_score=match.match_score,
                why_recommended=why,
                matching_skills=match.matching_skills,
                missing_skills=match.missing_skills,
            )
        )
    scored.sort(key=lambda x: x.match_score, reverse=True)
    return scored[:limit]

