from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.career import CareerChatMessage, CareerRoadmap
from app.models.user import User
from app.schemas.career import CareerChatRequest, RoadmapGenerateRequest, SkillGapRequest
from app.services.career_service import (
    chat_with_career_assistant,
    compute_skill_gap,
    generate_or_update_roadmap,
    toggle_roadmap_milestone,
)

router = APIRouter(prefix="/career", tags=["AI Career Assistant & Roadmaps"])


@router.post("/chat")
def career_chat(
    payload: CareerChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return chat_with_career_assistant(db, current_user, payload.session_id, payload.message)


@router.get("/chat/history")
def career_chat_history(
    session_id: str = Query(default="default"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(CareerChatMessage)
        .filter(CareerChatMessage.user_id == current_user.id, CareerChatMessage.session_id == session_id)
        .order_by(CareerChatMessage.created_at.asc())
        .all()
    )
    return [
        {"id": r.id, "role": r.role, "content": r.content, "created_at": r.created_at.isoformat()}
        for r in rows
    ]


@router.post("/skill-gap")
def analyze_skill_gap(
    payload: SkillGapRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return compute_skill_gap(db, current_user, payload.target_role)


@router.get("/roadmap")
def list_roadmaps(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = (
        db.query(CareerRoadmap)
        .filter(CareerRoadmap.user_id == current_user.id)
        .order_by(CareerRoadmap.updated_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "target_role": r.target_role,
            "current_skills": r.current_skills,
            "missing_skills": r.missing_skills,
            "milestones": r.milestones,
            "progress_pct": r.progress_pct,
            "updated_at": r.updated_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/roadmap/generate", status_code=201)
def generate_roadmap(
    payload: RoadmapGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = generate_or_update_roadmap(db, current_user, payload.target_role)
    return {
        "id": r.id,
        "target_role": r.target_role,
        "current_skills": r.current_skills,
        "missing_skills": r.missing_skills,
        "milestones": r.milestones,
        "progress_pct": r.progress_pct,
        "updated_at": r.updated_at.isoformat(),
    }


@router.patch("/roadmap/{roadmap_id}/milestones/{milestone_id}")
def toggle_milestone(
    roadmap_id: str,
    milestone_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = toggle_roadmap_milestone(db, current_user, roadmap_id, milestone_id)
    return {
        "id": r.id,
        "target_role": r.target_role,
        "milestones": r.milestones,
        "progress_pct": r.progress_pct,
    }

