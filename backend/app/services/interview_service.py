from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.interview import MockInterview
from app.models.user import User
from app.services.ai_service import call_llm_json
from app.services.notification_service import log_activity

INTERVIEW_QUESTION_BANKS: Dict[str, List[Dict[str, str]]] = {
    "HR": [
        {"prompt": "Tell me about yourself and what motivates your interest in software and technology careers.", "focus": "self-introduction & clarity"},
        {"prompt": "Describe a significant weakness you identified in yourself and the concrete steps you took to improve it.", "focus": "self-awareness & growth"},
        {"prompt": "Why should we hire you over other qualified freshers or candidates?", "focus": "value proposition"},
        {"prompt": "Where do you see your career growth in the next 3 to 5 years?", "focus": "career alignment"},
        {"prompt": "Tell me about a time you handled tight deadlines or unexpected feedback.", "focus": "resilience & professionalism"},
    ],
    "Technical": [
        {"prompt": "Explain the difference between processes and threads, and when you would choose multiprocessing over multithreading.", "focus": "OS & concurrency"},
        {"prompt": "What are ACID properties in DBMS, and how do indexes improve query latency while impacting write throughput?", "focus": "databases & trade-offs"},
        {"prompt": "Explain REST API idempotency, authentication with JWT, and how you handle rate limiting in production.", "focus": "backend engineering"},
        {"prompt": "Walk through your strongest technical project: architecture choices, bottlenecks you solved, and measurable results.", "focus": "project depth"},
        {"prompt": "Compare time and space complexity of hash tables vs balanced binary search trees for dynamic lookup workloads.", "focus": "DSA fundamentals"},
    ],
    "Coding": [
        {"prompt": "How would you design an O(n) algorithm to detect the longest subarray with sum equal to K? Walk through edge cases.", "focus": "prefix sums & hash map"},
        {"prompt": "Explain how to detect and remove a cycle in a singly linked list using O(1) extra space.", "focus": "Floyd's cycle detection"},
        {"prompt": "How would you implement an LRU Cache supporting O(1) get and put operations?", "focus": "hash map + doubly linked list"},
        {"prompt": "Explain how BFS and DFS differ in shortest-path discovery and memory consumption on large sparse graphs.", "focus": "graph traversal"},
        {"prompt": "Given a stream of integers, how do you maintain the running median efficiently?", "focus": "two heaps"},
    ],
    "Behavioral": [
        {"prompt": "Using the STAR method, describe a conflict within a team project and how you resolved it constructively.", "focus": "STAR & conflict resolution"},
        {"prompt": "Tell me about a time a technical approach failed. What did you learn and change afterward?", "focus": "ownership & reflection"},
        {"prompt": "Describe an initiative where you went beyond assigned responsibilities to improve a project.", "focus": "proactiveness"},
        {"prompt": "How do you prioritize competing tasks when multiple deliverables are due simultaneously?", "focus": "prioritization"},
        {"prompt": "Share an example of receiving critical feedback and turning it into measurable improvement.", "focus": "coachability"},
    ],
    "Managerial": [
        {"prompt": "If your team is 3 days from a release deadline and discovers a critical performance regression, how do you decide next steps?", "focus": "risk management"},
        {"prompt": "How do you balance technical debt reduction against urgent feature delivery pressure from stakeholders?", "focus": "trade-off communication"},
        {"prompt": "Describe how you would onboard a new teammate onto a complex codebase within their first two weeks.", "focus": "mentorship & planning"},
        {"prompt": "How do you handle a situation where a teammate consistently misses sprint commitments?", "focus": "leadership & empathy"},
        {"prompt": "Walk through how you estimate effort and break down an ambiguous product requirement.", "focus": "execution planning"},
    ],
}


def start_mock_interview(
    db: Session,
    user: User,
    category: str,
    company_name: Optional[str],
    mode: str,
    question_count: int,
) -> MockInterview:
    skills = ", ".join((user.profile.technical_skills or [])[:6]) if user.profile else "Python, SQL, Data Structures"
    questions: List[Dict[str, Any]] = []

    llm_data = call_llm_json(
        "Generate interview questions as JSON: {\"questions\": [{\"prompt\": \"...\", \"focus\": \"...\"}]}.",
        f"Category: {category}\nCompany: {company_name or 'General Tech'}\nCandidate skills: {skills}\nCount: {question_count}",
    )
    if llm_data and isinstance(llm_data.get("questions"), list) and llm_data["questions"]:
        for idx, q in enumerate(llm_data["questions"][:question_count]):
            questions.append({"index": idx, "prompt": q.get("prompt", ""), "focus": q.get("focus", category)})
    else:
        base_bank = INTERVIEW_QUESTION_BANKS.get(category, INTERVIEW_QUESTION_BANKS["Technical"])
        for idx in range(min(question_count, len(base_bank))):
            item = dict(base_bank[idx])
            if company_name and idx == 0:
                item["prompt"] = f"[{company_name} Focus] {item['prompt']}"
            questions.append({"index": idx, "prompt": item["prompt"], "focus": item["focus"]})

    interview = MockInterview(
        user_id=user.id,
        category=category,
        company_name=company_name,
        mode=mode,
        status="in_progress",
        questions=questions,
        answers=[],
    )
    db.add(interview)
    db.commit()
    db.refresh(interview)
    log_activity(db, user.id, "mock_interview_started", f"Started {category} ({mode}) interview")
    return interview


def _evaluate_single_answer(question: Dict[str, Any], answer_text: str, category: str) -> Dict[str, Any]:
    llm_eval = call_llm_json(
        "Evaluate this interview answer. Return JSON with keys: technical_score (0-100), communication_score (0-100), clarity_score (0-100), feedback (string), missing_concepts (list of strings), strength (string).",
        f"Category: {category}\nQuestion: {question['prompt']}\nFocus: {question.get('focus')}\nAnswer: {answer_text}",
    )
    if llm_eval and isinstance(llm_eval.get("technical_score"), (int, float)):
        tech = float(llm_eval["technical_score"])
        comm = float(llm_eval.get("communication_score", tech))
        clar = float(llm_eval.get("clarity_score", tech))
        return {
            "question_index": question["index"],
            "answer_text": answer_text,
            "technical_score": round(min(100.0, max(0.0, tech)), 1),
            "communication_score": round(min(100.0, max(0.0, comm)), 1),
            "clarity_score": round(min(100.0, max(0.0, clar)), 1),
            "feedback": str(llm_eval.get("feedback", "")),
            "missing_concepts": llm_eval.get("missing_concepts", []),
            "strength": str(llm_eval.get("strength", "Structured attempt")),
        }

    words = answer_text.split()
    wc = len(words)
    lower = answer_text.lower()
    has_structure = any(k in lower for k in ["first", "second", "because", "example", "result", "impact", "complexity", "trade-off"])
    has_metrics = any(ch.isdigit() for ch in answer_text)

    comm_score = min(95.0, round(42.0 + min(wc, 90) * 0.48 + (10.0 if has_structure else 0.0), 1))
    tech_score = min(95.0, round(40.0 + min(wc, 100) * 0.42 + (12.0 if has_structure else 0.0) + (6.0 if has_metrics else 0.0), 1))
    clarity_score = min(96.0, round(45.0 + (18.0 if 25 <= wc <= 220 else 7.0) + (12.0 if has_structure else 3.0), 1))

    missing = []
    if not has_metrics:
        missing.append("Add a concrete metric, complexity bound, or measurable outcome.")
    if wc < 30:
        missing.append(f"Expand depth around {question.get('focus', 'core concepts')} with an example.")

    return {
        "question_index": question["index"],
        "answer_text": answer_text,
        "technical_score": tech_score,
        "communication_score": comm_score,
        "clarity_score": clarity_score,
        "feedback": (
            "Clear and structured explanation."
            if comm_score >= 72
            else "Try structuring your response with Situation/Context, Technical Decision, and Measurable Outcome."
        ),
        "missing_concepts": missing,
        "strength": "Direct addressing of prompt" if wc >= 25 else "Concise response",
    }


def submit_interview_answer(db: Session, interview: MockInterview, question_index: int, answer_text: str) -> MockInterview:
    if interview.status == "completed":
        raise HTTPException(status_code=400, detail="This interview is already completed.")
    questions = interview.questions or []
    target_q = next((q for q in questions if q["index"] == question_index), None)
    if not target_q:
        raise HTTPException(status_code=404, detail="Question index not found.")

    evaluated = _evaluate_single_answer(target_q, answer_text, interview.category)
    answers = [a for a in (interview.answers or []) if a.get("question_index") != question_index]
    answers.append(evaluated)
    answers.sort(key=lambda x: x["question_index"])
    interview.answers = answers
    db.commit()
    db.refresh(interview)
    return interview


def complete_mock_interview(db: Session, user: User, interview: MockInterview) -> MockInterview:
    answers = interview.answers or []
    if not answers:
        raise HTTPException(status_code=400, detail="Submit at least one answer before completing the interview.")

    avg_tech = round(sum(a["technical_score"] for a in answers) / len(answers), 1)
    avg_comm = round(sum(a["communication_score"] for a in answers) / len(answers), 1)
    avg_clar = round(sum(a["clarity_score"] for a in answers) / len(answers), 1)
    total = round((avg_tech * 0.45 + avg_comm * 0.30 + avg_clar * 0.25), 1)

    strong = [a for a in answers if a["technical_score"] >= 70]
    weak = [a for a in answers if a["technical_score"] < 70]
    missing_concepts = list(dict.fromkeys(c for a in answers for c in a.get("missing_concepts", [])))

    interview.technical_score = avg_tech
    interview.communication_score = avg_comm
    interview.clarity_score = avg_clar
    interview.total_score = total
    interview.status = "completed"
    interview.completed_at = datetime.now(timezone.utc)
    interview.report = {
        "total_score": total,
        "strong_answers": [
            {"question_index": a["question_index"], "score": a["technical_score"], "strength": a["strength"]}
            for a in strong
        ],
        "weak_answers": [
            {"question_index": a["question_index"], "score": a["technical_score"], "feedback": a["feedback"]}
            for a in weak
        ],
        "missing_concepts": missing_concepts,
        "recommended_improvements": [
            "Practice structuring responses with explicit trade-offs and measurable outcomes.",
            "Review any weak concepts flagged above and re-attempt a targeted round.",
        ],
        "suggested_practice_questions": [
            q["prompt"]
            for q in (interview.questions or [])
            if any(w["question_index"] == q["index"] for w in weak)
        ] or ["Try a Company-specific or Coding round next to test applied depth."],
    }
    db.commit()
    db.refresh(interview)
    log_activity(db, user.id, "mock_interview_completed", f"Completed {interview.category} interview ({total}%)")
    return interview

