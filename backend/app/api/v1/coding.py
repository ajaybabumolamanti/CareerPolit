from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.coding import CodingChallenge, CodingSubmission
from app.models.user import User
from app.schemas.coding import (
    CodingChallengeOut,
    CodingExecuteRequest,
    CodingSubmissionOut,
    CodingSubmitRequest,
)
from app.services.coding_service import execute_in_sandbox, get_coding_leaderboard, submit_solution

router = APIRouter(prefix="/coding", tags=["Coding Arena"])


@router.get("/challenges", response_model=List[CodingChallengeOut])
def list_challenges(
    topic: Optional[str] = None,
    difficulty: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(CodingChallenge)
    if topic:
        query = query.filter(CodingChallenge.topic.ilike(f"%{topic}%"))
    if difficulty:
        query = query.filter(CodingChallenge.difficulty.ilike(difficulty))
    return [CodingChallengeOut.model_validate(c) for c in query.all()]


@router.get("/challenges/{slug}", response_model=CodingChallengeOut)
def get_challenge(slug: str, db: Session = Depends(get_db)):
    challenge = db.query(CodingChallenge).filter(CodingChallenge.slug == slug).first()
    if not challenge:
        raise HTTPException(status_code=404, detail="Coding challenge not found.")
    return CodingChallengeOut.model_validate(challenge)


@router.post("/execute")
def execute_code(
    payload: CodingExecuteRequest,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    sql_schema = None
    if payload.challenge_slug:
        ch = db.query(CodingChallenge).filter(CodingChallenge.slug == payload.challenge_slug).first()
        if ch:
            sql_schema = ch.sql_schema
    return execute_in_sandbox(payload.language, payload.source_code, payload.stdin, sql_schema)


@router.post("/submit", response_model=CodingSubmissionOut, status_code=201)
def submit_code(
    payload: CodingSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ch = db.query(CodingChallenge).filter(CodingChallenge.slug == payload.challenge_slug).first()
    if not ch:
        raise HTTPException(status_code=404, detail="Coding challenge not found.")
    sub = submit_solution(db, current_user, ch, payload.language, payload.source_code, payload.is_timed)
    return CodingSubmissionOut.model_validate(sub)


@router.get("/leaderboard")
def leaderboard(db: Session = Depends(get_db)):
    return get_coding_leaderboard(db)


@router.get("/progress")
def my_progress(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    subs = (
        db.query(CodingSubmission)
        .filter(CodingSubmission.user_id == current_user.id)
        .order_by(CodingSubmission.created_at.desc())
        .limit(50)
        .all()
    )
    solved_ids = list({s.challenge_id for s in subs if s.status == "accepted"})
    total_challenges = db.query(CodingChallenge).count()
    return {
        "solved_count": len(solved_ids),
        "total_challenges": total_challenges,
        "solved_challenge_ids": solved_ids,
        "recent_submissions": [CodingSubmissionOut.model_validate(s).model_dump() for s in subs[:15]],
    }

