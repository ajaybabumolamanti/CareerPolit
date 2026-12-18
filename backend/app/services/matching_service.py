import re
from typing import Dict, List, Optional, Set, Tuple

from sqlalchemy.orm import Session

from app.models.job import Job, JobMatch
from app.models.resume import Resume
from app.models.user import StudentProfile, User

KNOWN_SKILLS_TAXONOMY = [
    "python", "java", "c++", "c", "c#", "javascript", "typescript", "go", "golang", "rust", "php", "ruby", "scala", "kotlin",
    "sql", "postgresql", "mysql", "mongodb", "redis", "sqlite", "elasticsearch", "kafka",
    "react", "next.js", "nextjs", "angular", "vue", "node.js", "nodejs", "express", "nestjs", "fastapi", "django", "flask", "spring boot", "microservices",
    "html", "css", "tailwind", "graphql", "rest api", "rest apis", "grpc",
    "machine learning", "deep learning", "tensorflow", "pytorch", "scikit-learn", "nlp", "computer vision",
    "generative ai", "genai", "llm", "llms", "rag", "langchain", "langgraph", "llamaindex", "ai agents", "agentic ai", "prompt engineering", "fine-tuning", "hugging face", "openai", "transformers", "mlops",
    "data science", "data analytics", "pandas", "numpy", "power bi", "tableau", "spark", "airflow", "snowflake", "databricks",
    "aws", "azure", "gcp", "docker", "kubernetes", "terraform", "ci/cd", "devops", "linux", "git", "prometheus", "grafana",
    "cybersecurity", "appsec", "siem", "soc", "iam", "penetration testing", "networking", "oop", "data structures", "algorithms", "dbms", "operating systems", "system design",
]


def extract_skills_from_text(text: str) -> List[str]:
    lower = (text or "").lower()
    found: List[str] = []
    seen: Set[str] = set()
    for skill in KNOWN_SKILLS_TAXONOMY:
        pattern = r"(?<![a-z0-9])" + re.escape(skill) + r"(?![a-z0-9])"
        if re.search(pattern, lower):
            normalized = _canonical_skill(skill)
            if normalized.lower() not in seen:
                seen.add(normalized.lower())
                found.append(normalized)
    return found


def _canonical_skill(skill: str) -> str:
    mapping = {
        "python": "Python",
        "java": "Java",
        "c++": "C++",
        "c": "C",
        "c#": "C#",
        "javascript": "JavaScript",
        "typescript": "TypeScript",
        "go": "Go",
        "golang": "Go",
        "rust": "Rust",
        "php": "PHP",
        "sql": "SQL",
        "postgresql": "PostgreSQL",
        "mysql": "MySQL",
        "mongodb": "MongoDB",
        "redis": "Redis",
        "react": "React",
        "next.js": "Next.js",
        "nextjs": "Next.js",
        "node.js": "Node.js",
        "nodejs": "Node.js",
        "fastapi": "FastAPI",
        "django": "Django",
        "flask": "Flask",
        "spring boot": "Spring Boot",
        "rest api": "REST APIs",
        "rest apis": "REST APIs",
        "machine learning": "Machine Learning",
        "deep learning": "Deep Learning",
        "tensorflow": "TensorFlow",
        "pytorch": "PyTorch",
        "scikit-learn": "Scikit-learn",
        "nlp": "NLP",
        "llm": "LLM",
        "llms": "LLM",
        "rag": "RAG",
        "genai": "Generative AI",
        "generative ai": "Generative AI",
        "langchain": "LangChain",
        "langgraph": "LangGraph",
        "llamaindex": "LlamaIndex",
        "ai agents": "AI Agents",
        "agentic ai": "AI Agents",
        "hugging face": "Hugging Face",
        "openai": "OpenAI",
        "mlops": "MLOps",
        "data science": "Data Science",
        "data analytics": "Data Analytics",
        "power bi": "Power BI",
        "aws": "AWS",
        "azure": "Azure",
        "gcp": "GCP",
        "docker": "Docker",
        "kubernetes": "Kubernetes",
        "ci/cd": "CI/CD",
        "devops": "DevOps",
        "cybersecurity": "Cybersecurity",
        "appsec": "AppSec",
        "siem": "SIEM",
        "iam": "IAM",
        "git": "Git",
        "data structures": "Data Structures",
        "algorithms": "Algorithms",
        "dbms": "DBMS",
        "oop": "OOP",
    }
    return mapping.get(skill.lower(), skill.title())


def _collect_student_context(db: Session, user: User) -> Tuple[Set[str], Dict[str, str]]:
    profile: Optional[StudentProfile] = user.profile
    skills: Set[str] = set()
    if profile:
        for s in profile.technical_skills or []:
            skills.add(s.strip().lower())

    active_resume = (
        db.query(Resume)
        .filter(Resume.user_id == user.id, Resume.is_active.is_(True))
        .order_by(Resume.created_at.desc())
        .first()
    )
    if active_resume:
        for s in extract_skills_from_text(active_resume.raw_text):
            skills.add(s.lower())
        for s in (active_resume.parsed_data or {}).get("skills", []):
            skills.add(str(s).strip().lower())

    meta = {
        "degree": profile.degree if profile else "",
        "experience_level": profile.experience_level if profile else "Fresher",
        "preferred_roles": ", ".join(profile.preferred_roles or []) if profile else "",
        "preferred_locations": ", ".join(profile.preferred_locations or []) if profile else "",
        "has_resume": "yes" if active_resume else "no",
    }
    return skills, meta


def compute_job_match(db: Session, user: User, job: Job, persist: bool = True) -> JobMatch:
    student_skills, meta = _collect_student_context(db, user)
    req_skills = job.required_skills or extract_skills_from_text(f"{job.title} {job.description}")
    if not req_skills:
        req_skills = extract_skills_from_text(f"{job.title} {job.description}")

    matching: List[str] = []
    missing: List[str] = []
    for req in req_skills:
        if req.lower() in student_skills:
            matching.append(req)
        else:
            missing.append(req)

    if req_skills:
        skill_ratio = len(matching) / len(req_skills)
    else:
        skill_ratio = 0.55 if student_skills else 0.4

    role_bonus = 0.0
    title_lower = job.title.lower()
    if any(r.strip().lower() in title_lower for r in meta["preferred_roles"].split(",") if r.strip()):
        role_bonus += 12.0

    exp_bonus = 0.0
    if meta["experience_level"].lower() in job.experience_level.lower() or (
        "fresher" in meta["experience_level"].lower() and "intern" in job.job_type.lower()
    ):
        exp_bonus += 8.0

    loc_bonus = 0.0
    if job.is_remote or any(
        loc.strip().lower() in job.location.lower()
        for loc in meta["preferred_locations"].split(",")
        if loc.strip()
    ):
        loc_bonus += 5.0

    raw_score = min(98.0, max(15.0, round(skill_ratio * 75.0 + role_bonus + exp_bonus + loc_bonus, 1)))

    parts = []
    if matching:
        parts.append(f"You match {len(matching)} of {max(len(req_skills), len(matching))} key technical skills ({', '.join(matching[:5])}).")
    else:
        parts.append("Your current profile lists limited direct keyword overlap with the posting's extracted stack.")
    if role_bonus > 0:
        parts.append("The role title aligns with your preferred career roles.")
    if job.is_remote:
        parts.append("This opportunity supports remote work.")
    if meta["has_resume"] == "no":
        parts.append("Upload a resume for deeper project-level and keyword matching.")

    recommendations: List[str] = []
    if missing:
        recommendations.append(f"Build hands-on projects or add verified experience in: {', '.join(missing[:4])}.")
    recommendations.append(
        f"Tailor your resume summary and project bullets to emphasize {', '.join((matching or req_skills)[:3]) or job.title}."
    )
    if job.company_name:
        recommendations.append(f"Review {job.company_name}'s recruitment process and practice role-relevant questions before applying.")

    match = JobMatch(
        user_id=user.id,
        job_id=job.id,
        match_score=raw_score,
        matching_skills=matching,
        missing_skills=missing,
        explanation=" ".join(parts),
        recommendations=recommendations,
    )
    if persist:
        existing = (
            db.query(JobMatch)
            .filter(JobMatch.user_id == user.id, JobMatch.job_id == job.id)
            .first()
        )
        if existing:
            existing.match_score = match.match_score
            existing.matching_skills = match.matching_skills
            existing.missing_skills = match.missing_skills
            existing.explanation = match.explanation
            existing.recommendations = match.recommendations
            db.commit()
            db.refresh(existing)
            return existing
        db.add(match)
        db.commit()
        db.refresh(match)
    return match

