from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.job import Application
from app.models.user import User
from app.schemas.jobs import ApplicationCreate, ApplicationOut, ApplicationUpdate
from app.services.notification_service import log_activity

router = APIRouter(prefix="/applications", tags=["Application Tracker"])

ALLOWED_STATUSES = {
    "Interested",
    "Applied",
    "Assessment Pending",
    "Shortlisted",
    "Interview Scheduled",
    "Selected",
    "Rejected",
}


@router.get("", response_model=List[ApplicationOut])
def list_applications(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = (
        db.query(Application)
        .filter(Application.user_id == current_user.id)
        .order_by(Application.updated_at.desc())
        .all()
    )
    return [ApplicationOut.model_validate(r) for r in rows]


@router.post("", response_model=ApplicationOut, status_code=201)
def create_application(
    payload: ApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.status not in ALLOWED_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid status. Choose from: {', '.join(sorted(ALLOWED_STATUSES))}")
    app_row = Application(user_id=current_user.id, **payload.model_dump())
    db.add(app_row)
    db.commit()
    db.refresh(app_row)
    log_activity(db, current_user.id, "application_tracked", f"{app_row.role_title} at {app_row.company_name} ({app_row.status})")
    return ApplicationOut.model_validate(app_row)


@router.patch("/{application_id}", response_model=ApplicationOut)
def update_application(
    application_id: str,
    payload: ApplicationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    app_row = (
        db.query(Application)
        .filter(Application.id == application_id, Application.user_id == current_user.id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=404, detail="Tracked application not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "status" in updates and updates["status"] not in ALLOWED_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid application status.")
    for k, v in updates.items():
        setattr(app_row, k, v)
    db.commit()
    db.refresh(app_row)
    return ApplicationOut.model_validate(app_row)


@router.delete("/{application_id}", status_code=204)
def delete_application(
    application_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    app_row = (
        db.query(Application)
        .filter(Application.id == application_id, Application.user_id == current_user.id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=404, detail="Tracked application not found.")
    db.delete(app_row)
    db.commit()

