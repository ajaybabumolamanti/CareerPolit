from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.resume import Resume, ResumeAnalysis
from app.models.user import User
from app.schemas.resume import ResumeAnalysisOut, ResumeDecisionRequest, ResumeEditRequest, ResumeOut
from app.services.resume_service import (
    analyze_resume,
    apply_resume_decision,
    generate_resume_pdf_bytes,
    upload_resume,
)

router = APIRouter(prefix="/resumes", tags=["AI Resume Studio"])


@router.post("/upload", response_model=ResumeOut, status_code=201)
async def upload_resume_endpoint(
    file: UploadFile = File(...),
    title: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size exceeds 5 MB limit.")
    resume = upload_resume(db, current_user, file, content, title)
    return ResumeOut.model_validate(resume)


@router.get("", response_model=List[ResumeOut])
def list_resumes(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.version_number.desc())
        .all()
    )
    return [ResumeOut.model_validate(r) for r in rows]


@router.get("/{resume_id}")
def get_resume_detail(resume_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")
    latest_analysis = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.resume_id == resume.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .first()
    )
    return {
        "resume": ResumeOut.model_validate(resume),
        "latest_analysis": ResumeAnalysisOut.model_validate(latest_analysis) if latest_analysis else None,
    }


@router.post("/{resume_id}/analyze", response_model=ResumeAnalysisOut)
def analyze_resume_endpoint(resume_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")
    analysis = analyze_resume(db, current_user, resume)
    return ResumeAnalysisOut.model_validate(analysis)


@router.post("/{resume_id}/decision")
def resume_decision_endpoint(
    resume_id: str,
    payload: ResumeDecisionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")
    result = apply_resume_decision(
        db,
        current_user,
        resume,
        payload.analysis_id,
        payload.decision,
        payload.template_name,
    )
    return {
        "status": result["status"],
        "resume": ResumeOut.model_validate(result["resume"]),
        "analysis": ResumeAnalysisOut.model_validate(result["analysis"]),
    }


@router.put("/{resume_id}", response_model=ResumeOut)
def edit_resume_endpoint(
    resume_id: str,
    payload: ResumeEditRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")
    if payload.title is not None:
        resume.title = payload.title
    if payload.template_name is not None:
        resume.template_name = payload.template_name
    if payload.parsed_data is not None:
        resume.parsed_data = payload.parsed_data
    db.commit()
    db.refresh(resume)
    return ResumeOut.model_validate(resume)


@router.get("/{resume_id}/download")
def download_resume_pdf(resume_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")
    pdf_bytes = generate_resume_pdf_bytes(resume)
    filename = f"JobSphere_Resume_v{resume.version_number}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

