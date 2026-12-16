from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.placement import PlacementAttempt
from app.models.user import User
from app.schemas.placement import (
    PlacementAttemptOut,
    PlacementRoundSubmitRequest,
    PlacementStartRequest,
    QuestionOut,
)
from app.services.placement_service import (
    get_rounds_for_company,
    start_placement_attempt,
    submit_placement_round,
)

router = APIRouter(prefix="/placement", tags=["Five-Round Placement Prep"])


@router.get("/rounds")
def get_placement_rounds(company_slug: Optional[str] = None, db: Session = Depends(get_db)):
    return get_rounds_for_company(db, company_slug)


@router.post("/start", status_code=201)
def start_placement(
    payload: PlacementStartRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = start_placement_attempt(db, current_user, payload.company_slug, payload.mode, payload.round_number)
    return {
        "attempt": PlacementAttemptOut.model_validate(data["attempt"]),
        "current_round_config": data["current_round_config"],
        "questions": [QuestionOut.model_validate(q) for q in data["questions"]],
    }


@router.post("/attempts/{attempt_id}/submit-round")
def submit_round(
    attempt_id: str,
    payload: PlacementRoundSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    attempt = (
        db.query(PlacementAttempt)
        .filter(PlacementAttempt.id == attempt_id, PlacementAttempt.user_id == current_user.id)
        .first()
    )
    if not attempt:
        raise HTTPException(status_code=404, detail="Placement attempt not found.")
    data = submit_placement_round(db, current_user, attempt, payload.round_number, payload.responses)
    return {
        "attempt": PlacementAttemptOut.model_validate(data["attempt"]),
        "submitted_round": data["submitted_round"],
        "next_round_config": data["next_round_config"],
        "next_questions": [QuestionOut.model_validate(q) for q in data["next_questions"]],
    }


@router.get("/attempts", response_model=List[PlacementAttemptOut])
def list_attempts(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = (
        db.query(PlacementAttempt)
        .filter(PlacementAttempt.user_id == current_user.id)
        .order_by(PlacementAttempt.started_at.desc())
        .all()
    )
    return [PlacementAttemptOut.model_validate(r) for r in rows]

