from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.interview import MockInterview
from app.models.user import User
from app.schemas.interview import InterviewAnswerRequest, InterviewStartRequest, MockInterviewOut
from app.services.interview_service import (
    complete_mock_interview,
    start_mock_interview,
    submit_interview_answer,
)

router = APIRouter(prefix="/interviews", tags=["AI Mock Interviews"])


@router.post("/start", response_model=MockInterviewOut, status_code=201)
def start_interview(
    payload: InterviewStartRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    interview = start_mock_interview(
        db,
        current_user,
        payload.category,
        payload.company_name,
        payload.mode,
        payload.question_count,
    )
    return MockInterviewOut.model_validate(interview)


@router.post("/{interview_id}/answer", response_model=MockInterviewOut)
def answer_question(
    interview_id: str,
    payload: InterviewAnswerRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    interview = (
        db.query(MockInterview)
        .filter(MockInterview.id == interview_id, MockInterview.user_id == current_user.id)
        .first()
    )
    if not interview:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    updated = submit_interview_answer(db, interview, payload.question_index, payload.answer_text)
    return MockInterviewOut.model_validate(updated)


@router.post("/{interview_id}/complete", response_model=MockInterviewOut)
def complete_interview(
    interview_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    interview = (
        db.query(MockInterview)
        .filter(MockInterview.id == interview_id, MockInterview.user_id == current_user.id)
        .first()
    )
    if not interview:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    completed = complete_mock_interview(db, current_user, interview)
    return MockInterviewOut.model_validate(completed)


@router.get("", response_model=List[MockInterviewOut])
def list_interviews(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = (
        db.query(MockInterview)
        .filter(MockInterview.user_id == current_user.id)
        .order_by(MockInterview.created_at.desc())
        .all()
    )
    return [MockInterviewOut.model_validate(r) for r in rows]


@router.get("/{interview_id}", response_model=MockInterviewOut)
def get_interview(interview_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    interview = (
        db.query(MockInterview)
        .filter(MockInterview.id == interview_id, MockInterview.user_id == current_user.id)
        .first()
    )
    if not interview:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    return MockInterviewOut.model_validate(interview)

