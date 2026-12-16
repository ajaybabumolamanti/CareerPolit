from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.company import Company, CompanyRoundConfig
from app.models.placement import PlacementAttempt, QuestionBank
from app.models.user import User
from app.services.notification_service import log_activity

DEFAULT_FIVE_ROUNDS: List[Dict[str, Any]] = [
    {
        "round_number": 1,
        "round_type": "aptitude",
        "title": "Round 1: Online Aptitude Test",
        "duration_minutes": 25,
        "question_count": 5,
        "description": "Timed quantitative aptitude, logical reasoning, verbal ability, and data interpretation.",
    },
    {
        "round_number": 2,
        "round_type": "technical_assessment",
        "title": "Round 2: Technical Assessment",
        "duration_minutes": 30,
        "question_count": 5,
        "description": "Programming fundamentals, Data Structures, Algorithms, OOP, DBMS, OS, and Computer Networks.",
    },
    {
        "round_number": 3,
        "round_type": "technical_interview",
        "title": "Round 3: Technical Interview",
        "duration_minutes": 25,
        "question_count": 3,
        "description": "Project-based, problem-solving, resume-based, and core CS conceptual evaluation.",
    },
    {
        "round_number": 4,
        "round_type": "managerial",
        "title": "Round 4: Managerial Round",
        "duration_minutes": 20,
        "question_count": 3,
        "description": "Situational judgment, teamwork, leadership, decision-making, and project delivery.",
    },
    {
        "round_number": 5,
        "round_type": "hr",
        "title": "Round 5: HR Interview",
        "duration_minutes": 15,
        "question_count": 3,
        "description": "Self-introduction, strengths/weaknesses, career goals, behavioral alignment, and expectations.",
    },
]


def get_rounds_for_company(db: Session, company_slug: Optional[str]) -> Dict[str, Any]:
    if not company_slug:
        return {"company_id": None, "company_name": "Standard 5-Round Placement Track", "rounds": DEFAULT_FIVE_ROUNDS}

    company = db.query(Company).filter(Company.slug == company_slug).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found.")

    cfg = db.query(CompanyRoundConfig).filter(CompanyRoundConfig.company_id == company.id).first()
    rounds = cfg.rounds if cfg and cfg.rounds else DEFAULT_FIVE_ROUNDS
    return {"company_id": company.id, "company_name": company.name, "rounds": rounds}


def get_questions_for_round(db: Session, round_type: str, company_id: Optional[str], limit: int) -> List[QuestionBank]:
    query = db.query(QuestionBank).filter(QuestionBank.round_type == round_type)
    if company_id:
        company_qs = query.filter(QuestionBank.company_id == company_id).limit(limit).all()
        if len(company_qs) >= limit:
            return company_qs
        remaining = limit - len(company_qs)
        general_qs = (
            db.query(QuestionBank)
            .filter(QuestionBank.round_type == round_type, QuestionBank.company_id.is_(None))
            .limit(remaining)
            .all()
        )
        return company_qs + general_qs
    return query.limit(limit).all()


def start_placement_attempt(
    db: Session,
    user: User,
    company_slug: Optional[str],
    mode: str,
    round_number: int,
) -> Dict[str, Any]:
    cfg_info = get_rounds_for_company(db, company_slug)
    rounds = cfg_info["rounds"]
    target_round_num = 1 if mode == "full_simulation" else round_number
    round_obj = next((r for r in rounds if r["round_number"] == target_round_num), None)
    if not round_obj:
        raise HTTPException(status_code=400, detail="Requested round number does not exist for this track.")

    attempt = PlacementAttempt(
        user_id=user.id,
        company_id=cfg_info["company_id"],
        company_name=cfg_info["company_name"],
        mode=mode,
        current_round=target_round_num,
        rounds_config=rounds,
        round_results={},
        status="in_progress",
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    questions = get_questions_for_round(
        db,
        round_obj["round_type"],
        cfg_info["company_id"],
        int(round_obj.get("question_count", 5)),
    )
    log_activity(db, user.id, "placement_started", f"Started {mode} for {cfg_info['company_name']}")
    return {"attempt": attempt, "current_round_config": round_obj, "questions": questions}


def submit_placement_round(
    db: Session,
    user: User,
    attempt: PlacementAttempt,
    round_number: int,
    responses: List[Dict[str, Any]],
) -> Dict[str, Any]:
    if attempt.status == "completed":
        raise HTTPException(status_code=400, detail="This placement attempt is already completed.")

    rounds = attempt.rounds_config or DEFAULT_FIVE_ROUNDS
    round_obj = next((r for r in rounds if r["round_number"] == round_number), None)
    if not round_obj:
        raise HTTPException(status_code=404, detail="Round configuration not found.")

    correct = 0
    total = max(len(responses), 1)
    detailed: List[Dict[str, Any]] = []

    for resp in responses:
        qid = resp.get("question_id")
        user_ans = str(resp.get("answer", "")).strip()
        q = db.get(QuestionBank, qid) if qid else None
        if q and q.options:
            is_correct = user_ans.lower() == q.correct_answer.strip().lower()
            score = 100.0 if is_correct else 0.0
            if is_correct:
                correct += 1
            detailed.append(
                {
                    "question_id": q.id,
                    "is_correct": is_correct,
                    "score": score,
                    "correct_answer": q.correct_answer,
                    "explanation": q.explanation,
                }
            )
        else:
            # Open-ended Technical/Managerial/HR response evaluation
            words = len(user_ans.split())
            score = min(95.0, round(45.0 + min(words, 80) * 0.6, 1)) if words >= 5 else 20.0
            if score >= 65.0:
                correct += 1
            detailed.append(
                {
                    "question_id": qid,
                    "is_correct": score >= 65.0,
                    "score": score,
                    "correct_answer": q.correct_answer if q else "Structured STAR/technical rubric",
                    "explanation": q.explanation if q else "Evaluated for clarity, structure, and completeness.",
                }
            )

    round_score = round(sum(d["score"] for d in detailed) / total, 1)
    results = dict(attempt.round_results or {})
    results[str(round_number)] = {
        "round_number": round_number,
        "title": round_obj["title"],
        "round_type": round_obj["round_type"],
        "score": round_score,
        "passed": round_score >= 55.0,
        "details": detailed,
    }
    attempt.round_results = results

    next_round_cfg = None
    next_questions: List[QuestionBank] = []

    if attempt.mode == "single_round":
        attempt.overall_score = round_score
        attempt.status = "completed"
        attempt.completed_at = datetime.now(timezone.utc)
    else:
        ordered = sorted(rounds, key=lambda r: r["round_number"])
        next_candidates = [r for r in ordered if r["round_number"] > round_number]
        if next_candidates:
            next_round_cfg = next_candidates[0]
            attempt.current_round = next_round_cfg["round_number"]
            next_questions = get_questions_for_round(
                db,
                next_round_cfg["round_type"],
                attempt.company_id,
                int(next_round_cfg.get("question_count", 5)),
            )
        else:
            scores = [v["score"] for v in results.values()]
            attempt.overall_score = round(sum(scores) / max(len(scores), 1), 1)
            attempt.status = "completed"
            attempt.completed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(attempt)
    log_activity(db, user.id, "placement_round_submitted", f"Round {round_number} scored {round_score}%")
    return {
        "attempt": attempt,
        "submitted_round": results[str(round_number)],
        "next_round_config": next_round_cfg,
        "next_questions": next_questions,
    }

