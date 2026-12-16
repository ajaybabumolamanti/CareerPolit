from typing import Any, Dict, List

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.career import CareerChatMessage, CareerRoadmap
from app.models.company import Company
from app.models.job import Job
from app.models.resume import ResumeAnalysis
from app.models.user import User
from app.services.ai_service import call_llm_text
from app.services.notification_service import log_activity

CAREER_BLUEPRINTS: Dict[str, Dict[str, Any]] = {
    "AI Engineer": {
        "required_skills": ["Python", "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "SQL", "REST APIs", "Docker", "MLOps"],
        "milestones": [
            {"id": "m1", "title": "Python & Linear Algebra Foundations", "priority": "High", "exercise": "Implement gradient descent and matrix factorization from scratch in NumPy.", "project": "Predictive Salary & Skill Regression Pipeline", "completed": False},
            {"id": "m2", "title": "Classical ML & Scikit-learn Pipelines", "priority": "High", "exercise": "Build cross-validated classification models with feature engineering.", "project": "Resume-Job Semantic Matcher", "completed": False},
            {"id": "m3", "title": "Deep Learning (PyTorch / TensorFlow)", "priority": "High", "exercise": "Train a transformer fine-tuning notebook on text classification.", "project": "Custom NLP Document Classifier", "completed": False},
            {"id": "m4", "title": "LLM APIs, RAG & Model Deployment", "priority": "Medium", "exercise": "Serve an ML inference endpoint with FastAPI and Docker.", "project": "Production RAG Career Copilot API", "completed": False},
            {"id": "m5", "title": "MLOps, Evaluation & Monitoring", "priority": "Medium", "exercise": "Add automated evaluation metrics and latency logging.", "project": "End-to-End CI/CD ML Pipeline", "completed": False},
        ],
    },
    "Machine Learning Engineer": {
        "required_skills": ["Python", "SQL", "Machine Learning", "Scikit-learn", "PyTorch", "Docker", "Kubernetes", "CI/CD", "MLOps"],
        "milestones": [
            {"id": "m1", "title": "Algorithmic Coding & Python Performance", "priority": "High", "exercise": "Solve 30 array/graph challenges and profile NumPy vectorization.", "project": "Fast Feature Store Prototype", "completed": False},
            {"id": "m2", "title": "Supervised & Unsupervised Modeling", "priority": "High", "exercise": "Benchmark XGBoost, LightGBM, and neural baselines.", "project": "Customer Churn Prediction Engine", "completed": False},
            {"id": "m3", "title": "Distributed Training & PyTorch", "priority": "Medium", "exercise": "Implement custom Dataset/DataLoader pipelines.", "project": "Image or Text Embedding Search", "completed": False},
            {"id": "m4", "title": "Model Serving & Containerization", "priority": "High", "exercise": "Package an inference API with FastAPI + Docker.", "project": "Containerized Fraud Detection Service", "completed": False},
        ],
    },
    "Data Analyst": {
        "required_skills": ["SQL", "Python", "Pandas", "Power BI", "Tableau", "Excel", "Statistics"],
        "milestones": [
            {"id": "m1", "title": "Advanced SQL & Window Functions", "priority": "High", "exercise": "Write CTEs, rankings, and cohort retention queries.", "project": "E-commerce Cohort & Funnel SQL Analysis", "completed": False},
            {"id": "m2", "title": "Python Data Wrangling (Pandas & NumPy)", "priority": "High", "exercise": "Clean and merge multi-table messy CSV datasets.", "project": "Automated Job Market Trend Analyzer", "completed": False},
            {"id": "m3", "title": "BI Dashboards (Power BI / Tableau)", "priority": "Medium", "exercise": "Design executive KPI dashboards with drill-downs.", "project": "Hiring & Placement Analytics Dashboard", "completed": False},
        ],
    },
    "Data Scientist": {
        "required_skills": ["Python", "SQL", "Machine Learning", "Pandas", "NumPy", "Scikit-learn", "Statistics", "NLP"],
        "milestones": [
            {"id": "m1", "title": "Probability, Hypothesis Testing & A/B Testing", "priority": "High", "exercise": "Run t-tests, chi-square tests, and confidence intervals.", "project": "A/B Experimentation Decision Simulator", "completed": False},
            {"id": "m2", "title": "Predictive Modeling & Feature Importance", "priority": "High", "exercise": "Apply SHAP explainability on tabular models.", "project": "Credit Risk Scoring Study", "completed": False},
            {"id": "m3", "title": "NLP & Recommendation Systems", "priority": "Medium", "exercise": "Build collaborative filtering + cosine similarity recommenders.", "project": "Skill & Course Recommendation Engine", "completed": False},
        ],
    },
    "Full Stack Developer": {
        "required_skills": ["JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Python", "FastAPI", "PostgreSQL", "REST APIs", "Git"],
        "milestones": [
            {"id": "m1", "title": "TypeScript & Modern React / Next.js", "priority": "High", "exercise": "Build accessible responsive layouts with App Router.", "project": "Interactive Analytics Workspace", "completed": False},
            {"id": "m2", "title": "Backend APIs & Relational Databases", "priority": "High", "exercise": "Design normalized PostgreSQL schemas with JWT auth.", "project": "RESTful Multi-Tenant Task & Auth API", "completed": False},
            {"id": "m3", "title": "Testing, Security & Cloud Deployment", "priority": "Medium", "exercise": "Write integration tests and deploy frontend + backend.", "project": "Deployed Full-Stack SaaS Application", "completed": False},
        ],
    },
    "Software Engineer": {
        "required_skills": ["Python", "Java", "C++", "Data Structures", "Algorithms", "OOP", "DBMS", "Operating Systems", "SQL", "Git"],
        "milestones": [
            {"id": "m1", "title": "DSA & Problem Solving Mastery", "priority": "High", "exercise": "Solve arrays, trees, graphs, and dynamic programming problems.", "project": "Algorithm Visualizer / Benchmarker", "completed": False},
            {"id": "m2", "title": "CS Core (OOP, DBMS, OS, Networks)", "priority": "High", "exercise": "Complete all 5-round technical placement assessments.", "project": "Mini Relational Query Engine or Cache", "completed": False},
            {"id": "m3", "title": "System Design & Production APIs", "priority": "Medium", "exercise": "Design scalable rate-limited REST backends.", "project": "Distributed Job Queue & Scheduler", "completed": False},
        ],
    },
    "Cybersecurity Engineer": {
        "required_skills": ["Linux", "Networking", "Python", "Cybersecurity", "SQL", "Docker", "Git"],
        "milestones": [
            {"id": "m1", "title": "Networking, TCP/IP & Linux Hardening", "priority": "High", "exercise": "Audit open ports, permissions, and firewall policies.", "project": "Automated Linux Security Baseline Scanner", "completed": False},
            {"id": "m2", "title": "Web App Security (OWASP Top 10)", "priority": "High", "exercise": "Identify and patch SQLi, XSS, CSRF, and auth flaws.", "project": "Secure Auth & API Audit Report", "completed": False},
            {"id": "m3", "title": "Threat Detection & Security Automation", "priority": "Medium", "exercise": "Write Python log parsers for anomaly detection.", "project": "Suspicious URL & Phishing Heuristic Detector", "completed": False},
        ],
    },
}


def compute_skill_gap(db: Session, user: User, target_role: str) -> Dict[str, Any]:
    blueprint = CAREER_BLUEPRINTS.get(target_role) or CAREER_BLUEPRINTS["Software Engineer"]
    current_raw = set(s.strip().lower() for s in (user.profile.technical_skills or []) if s.strip()) if user.profile else set()

    latest_analysis = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == user.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .first()
    )
    if latest_analysis:
        for s in latest_analysis.extracted_skills or []:
            current_raw.add(s.strip().lower())

    required = blueprint["required_skills"]
    matched = [s for s in required if s.lower() in current_raw]
    missing = [s for s in required if s.lower() not in current_raw]

    learning_plan = []
    for idx, skill in enumerate(missing):
        learning_plan.append(
            {
                "skill": skill,
                "priority": "High" if idx < 3 else "Medium",
                "practice_exercise": f"Complete 2 focused exercises applying {skill} in the Coding Arena or local lab.",
                "recommended_project": f"Build a portfolio module demonstrating {skill} for {target_role}.",
            }
        )

    return {
        "target_role": target_role,
        "current_skills": matched,
        "missing_skills": missing,
        "readiness_pct": round((len(matched) / max(len(required), 1)) * 100, 1),
        "learning_plan": learning_plan,
        "available_roles": list(CAREER_BLUEPRINTS.keys()),
    }


def generate_or_update_roadmap(db: Session, user: User, target_role: str) -> CareerRoadmap:
    gap = compute_skill_gap(db, user, target_role)
    blueprint = CAREER_BLUEPRINTS.get(target_role) or CAREER_BLUEPRINTS["Software Engineer"]

    existing = (
        db.query(CareerRoadmap)
        .filter(CareerRoadmap.user_id == user.id, CareerRoadmap.target_role == target_role)
        .first()
    )
    if existing:
        existing.current_skills = gap["current_skills"]
        existing.missing_skills = gap["missing_skills"]
        db.commit()
        db.refresh(existing)
        return existing

    roadmap = CareerRoadmap(
        user_id=user.id,
        target_role=target_role,
        current_skills=gap["current_skills"],
        missing_skills=gap["missing_skills"],
        milestones=blueprint["milestones"],
        progress_pct=0.0,
    )
    db.add(roadmap)
    if user.profile:
        user.profile.target_career = target_role
    db.commit()
    db.refresh(roadmap)
    log_activity(db, user.id, "roadmap_generated", f"Generated roadmap for {target_role}")
    return roadmap


def toggle_roadmap_milestone(db: Session, user: User, roadmap_id: str, milestone_id: str) -> CareerRoadmap:
    roadmap = (
        db.query(CareerRoadmap)
        .filter(CareerRoadmap.id == roadmap_id, CareerRoadmap.user_id == user.id)
        .first()
    )
    if not roadmap:
        raise HTTPException(status_code=404, detail="Career roadmap not found.")

    updated = []
    completed_count = 0
    found = False
    for m in roadmap.milestones or []:
        item = dict(m)
        if item.get("id") == milestone_id:
            item["completed"] = not bool(item.get("completed"))
            found = True
        if item.get("completed"):
            completed_count += 1
        updated.append(item)

    if not found:
        raise HTTPException(status_code=404, detail="Milestone not found.")

    roadmap.milestones = updated
    roadmap.progress_pct = round((completed_count / max(len(updated), 1)) * 100, 1)
    db.commit()
    db.refresh(roadmap)
    return roadmap


def chat_with_career_assistant(db: Session, user: User, session_id: str, message: str) -> Dict[str, Any]:
    db.add(CareerChatMessage(user_id=user.id, session_id=session_id, role="user", content=message))
    db.commit()

    profile = user.profile
    skills = ", ".join(profile.technical_skills or []) if profile else "Not specified"
    target = profile.target_career if profile else "Software Engineer"
    exp = profile.experience_level if profile else "Fresher"

    # Gather real DB grounding context
    live_jobs = (
        db.query(Job)
        .filter(Job.is_approved.is_(True), Job.verification_status == "verified")
        .order_by(Job.posted_at.desc())
        .limit(5)
        .all()
    )
    internships = (
        db.query(Job)
        .filter(Job.job_type == "internship", Job.is_approved.is_(True))
        .order_by(Job.posted_at.desc())
        .limit(4)
        .all()
    )
    latest_resume = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == user.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .first()
    )
    history = (
        db.query(CareerChatMessage)
        .filter(CareerChatMessage.user_id == user.id, CareerChatMessage.session_id == session_id)
        .order_by(CareerChatMessage.created_at.desc())
        .limit(6)
        .all()
    )
    history_text = "\n".join(f"{m.role}: {m.content}" for m in reversed(history))

    context_summary = (
        f"Student Profile: Name={profile.full_name if profile else user.email}, Degree={profile.degree if profile else ''}, "
        f"Branch={profile.branch if profile else ''}, Experience={exp}, Target={target}, Skills={skills}.\n"
        f"Latest Resume ATS Score: {latest_resume.ats_score if latest_resume else 'No resume analyzed yet'}.\n"
        f"Active Verified Jobs in DB: {[(j.title + ' at ' + j.company_name) for j in live_jobs]}.\n"
        f"Active Internships in DB: {[(i.title + ' at ' + i.company_name) for i in internships]}."
    )

    llm_reply = call_llm_text(
        "You are JobSphere AI Career Assistant. Give accurate, personalized, actionable advice grounded strictly in the user's profile and real database context. Never invent job openings or fake salaries.",
        f"{context_summary}\n\nRecent conversation:\n{history_text}\n\nUser question: {message}",
    )

    if llm_reply:
        reply_text = llm_reply
    else:
        reply_text = _deterministic_career_reply(db, user, message, live_jobs, internships, latest_resume)

    assistant_msg = CareerChatMessage(user_id=user.id, session_id=session_id, role="assistant", content=reply_text)
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)
    return {"reply": reply_text, "message_id": assistant_msg.id, "session_id": session_id}


def _deterministic_career_reply(
    db: Session,
    user: User,
    message: str,
    live_jobs: List[Job],
    internships: List[Job],
    latest_resume: Any,
) -> str:
    low = message.lower()
    profile = user.profile
    skills = profile.technical_skills if profile else []
    target = (profile.target_career if profile else "Software Engineer") or "Software Engineer"

    if "internship" in low:
        if internships:
            picks = "\n".join(f"- **{i.title}** at **{i.company_name}** ({i.location}) — [Apply]({i.official_url})" for i in internships[:3])
            return f"Based on your skills ({', '.join(skills[:5]) or 'entry-level engineering'}), here are verified internships currently in JobSphere AI:\n{picks}\n\nVisit the **Internship Finder** page for full AI match reasoning."
        return "No verified internships are currently cached in the database yet. Ask an admin to run the Job Aggregator in the Admin Dashboard to fetch live openings."

    if "resume" in low:
        if latest_resume:
            return (
                f"Your latest analyzed resume scored **{latest_resume.overall_score}/100** (ATS: **{latest_resume.ats_score}%**).\n"
                f"Missing keywords for {target}: {', '.join(latest_resume.missing_keywords[:5]) or 'None'}.\n"
                "Head to **AI Resume Studio** to review specific section issues and choose Accept or Reject changes."
            )
        return "You haven't uploaded a resume yet. Upload your PDF or DOCX resume in **AI Resume Studio** to receive ATS scoring and non-destructive improvement suggestions."

    if any(c in low for c in ["tcs", "infosys", "wipro", "accenture", "amazon", "google", "microsoft", "ibm", "deloitte", "cognizant", "capgemini"]):
        companies = db.query(Company).all()
        matched_comp = next((c for c in companies if c.name.lower() in low or c.slug in low), None)
        if matched_comp:
            rounds = ", ".join(r.get("title", "") for r in (matched_comp.recruitment_process or []))
            return (
                f"**{matched_comp.name} Preparation Guide**:\n"
                f"- **Core Skills**: {', '.join(matched_comp.required_skills)}\n"
                f"- **Process**: {rounds or 'Standard multi-round technical & HR assessment'}\n"
                f"- **Official Careers**: {matched_comp.careers_url}\n\n"
                "Open **Company Prep** to practice their 2022–2026 question bank and 5-round simulation."
            )

    if "ai engineer" in low or "skill" in low or "learn" in low:
        gap = compute_skill_gap(db, user, "AI Engineer" if "ai engineer" in low else target)
        return (
            f"For **{gap['target_role']}** (current readiness: **{gap['readiness_pct']}%**):\n"
            f"- **Matched Skills**: {', '.join(gap['current_skills']) or 'None yet'}\n"
            f"- **Priority Missing Skills**: {', '.join(gap['missing_skills'][:5]) or 'All core skills covered!'}\n\n"
            "Open the **Skill Gap & Roadmap** tab to generate and track your step-by-step learning milestones."
        )

    job_lines = "\n".join(f"- **{j.title}** at **{j.company_name}** ({j.location})" for j in live_jobs[:3])
    return (
        f"Hi {profile.full_name if profile else 'there'}! You're targeting **{target}** ({profile.experience_level if profile else 'Fresher'}) "
        f"with skills: {', '.join(skills[:6]) or 'not listed yet'}.\n\n"
        + (f"Recent verified opportunities in JobSphere AI:\n{job_lines}\n\n" if job_lines else "")
        + "You can ask me about specific companies (e.g., TCS, Amazon, Google), resume feedback, internships, or skills to learn next."
    )

