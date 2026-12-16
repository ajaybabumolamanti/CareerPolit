from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.company import Company, CompanyRoundConfig
from app.models.job import Job
from app.models.placement import QuestionBank
from app.schemas.jobs import JobOut
from app.schemas.placement import PracticeTestSubmitRequest, QuestionOut
from app.services.placement_service import DEFAULT_FIVE_ROUNDS

router = APIRouter(prefix="/companies", tags=["Companies & Question Banks"])


@router.get("")
def list_companies(q: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(Company)
    if q:
        query = query.filter(Company.name.ilike(f"%{q}%"))
    companies = query.order_by(Company.name.asc()).all()
    result = []
    for c in companies:
        open_count = (
            db.query(Job)
            .filter(
                (Job.company_id == c.id) | (Job.company_name.ilike(f"%{c.name}%")),
                Job.is_approved.is_(True),
                Job.verification_status != "expired",
            )
            .count()
        )
        result.append(
            {
                "id": c.id,
                "name": c.name,
                "slug": c.slug,
                "industry": c.industry,
                "headquarters": c.headquarters,
                "overview": c.overview,
                "careers_url": c.careers_url,
                "required_skills": c.required_skills,
                "logo_color": c.logo_color,
                "active_vacancies_count": open_count,
            }
        )
    return result


@router.get("/{slug}")
def get_company_detail(slug: str, db: Session = Depends(get_db)):
    company = db.query(Company).filter(Company.slug == slug).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company profile not found.")
    cfg = db.query(CompanyRoundConfig).filter(CompanyRoundConfig.company_id == company.id).first()
    vacancies = (
        db.query(Job)
        .filter(
            (Job.company_id == company.id) | (Job.company_name.ilike(f"%{company.name}%")),
            Job.is_approved.is_(True),
            Job.verification_status != "expired",
        )
        .order_by(Job.posted_at.desc())
        .limit(10)
        .all()
    )
    return {
        "id": company.id,
        "name": company.name,
        "slug": company.slug,
        "industry": company.industry,
        "headquarters": company.headquarters,
        "overview": company.overview,
        "careers_url": company.careers_url,
        "eligibility_criteria": company.eligibility_criteria,
        "recruitment_process": company.recruitment_process,
        "required_skills": company.required_skills,
        "internship_programs": company.internship_programs,
        "interview_experiences": company.interview_experiences,
        "prep_roadmap": company.prep_roadmap,
        "logo_color": company.logo_color,
        "custom_rounds": cfg.rounds if cfg else DEFAULT_FIVE_ROUNDS,
        "recent_vacancies": [JobOut.model_validate(v) for v in vacancies],
    }


@router.get("/{slug}/questions")
def get_company_questions(
    slug: str,
    year: Optional[int] = Query(default=None, ge=2022, le=2026),
    round_type: Optional[str] = None,
    difficulty: Optional[str] = None,
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.slug == slug).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found.")
    query = db.query(QuestionBank).filter(
        (QuestionBank.company_id == company.id) | (QuestionBank.company_id.is_(None))
    )
    if year:
        query = query.filter(QuestionBank.year == year)
    if round_type:
        query = query.filter(QuestionBank.round_type == round_type)
    if difficulty:
        query = query.filter(QuestionBank.difficulty == difficulty)
    rows = query.order_by(QuestionBank.year.desc()).all()
    return [QuestionOut.model_validate(r) for r in rows]


@router.post("/{slug}/practice-test")
def grade_company_practice_test(slug: str, payload: PracticeTestSubmitRequest, db: Session = Depends(get_db)):
    company = db.query(Company).filter(Company.slug == slug).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found.")
    correct = 0
    total = max(len(payload.answers), 1)
    breakdown = []
    for qid, selected in payload.answers.items():
        q = db.get(QuestionBank, qid)
        if not q:
            continue
        is_ok = selected.strip().lower() == q.correct_answer.strip().lower()
        if is_ok:
            correct += 1
        breakdown.append(
            {
                "question_id": q.id,
                "is_correct": is_ok,
                "correct_answer": q.correct_answer,
                "explanation": q.explanation,
                "source_tier": q.source_tier,
                "source_attribution": q.source_attribution,
            }
        )
    return {
        "company": company.name,
        "score_pct": round((correct / total) * 100, 1),
        "correct_count": correct,
        "total_count": len(breakdown),
        "breakdown": breakdown,
    }

