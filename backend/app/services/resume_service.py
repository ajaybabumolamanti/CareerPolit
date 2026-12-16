import io
import re
from typing import Any, Dict, List, Optional

from docx import Document
from fastapi import HTTPException, UploadFile, status
from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
from sqlalchemy.orm import Session

from app.models.resume import Resume, ResumeAnalysis
from app.models.user import User
from app.services.ai_service import call_llm_json
from app.services.matching_service import extract_skills_from_text
from app.services.notification_service import create_notification, log_activity

ROLE_EXPECTED_SKILLS = {
    "AI Engineer": ["Python", "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "SQL", "Docker", "REST APIs"],
    "Data Scientist": ["Python", "SQL", "Machine Learning", "Pandas", "NumPy", "Scikit-learn", "Statistics", "Power BI"],
    "Full Stack Developer": ["JavaScript", "TypeScript", "React", "Next.js", "Node.js", "SQL", "REST APIs", "Git"],
    "Software Engineer": ["Python", "Java", "C++", "Data Structures", "Algorithms", "OOP", "DBMS", "Git", "SQL"],
}


def extract_text_from_upload(file: UploadFile, content: bytes) -> str:
    filename = (file.filename or "").lower()
    if filename.endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(content))
            text = "\n".join((page.extract_text() or "") for page in reader.pages)
            return text.strip()
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Failed to parse PDF resume: {exc}")
    elif filename.endswith(".docx"):
        try:
            doc = Document(io.BytesIO(content))
            parts = [p.text for p in doc.paragraphs if p.text.strip()]
            for table in doc.tables:
                for row in table.rows:
                    parts.append(" | ".join(cell.text.strip() for cell in row.cells if cell.text.strip()))
            return "\n".join(parts).strip()
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Failed to parse DOCX resume: {exc}")
    elif filename.endswith(".txt"):
        return content.decode("utf-8", errors="ignore").strip()
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported resume format. Please upload a PDF or DOCX file.",
    )


def parse_resume_structure(raw_text: str, user: User) -> Dict[str, Any]:
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
    profile = user.profile
    skills = extract_skills_from_text(raw_text)

    sections: Dict[str, List[str]] = {
        "summary": [],
        "education": [],
        "projects": [],
        "experience": [],
        "certifications": [],
    }
    current = "summary"
    for line in lines:
        low = line.lower().strip(": ")
        if low in ("education", "academic background", "academics"):
            current = "education"
            continue
        if low in ("projects", "academic projects", "key projects"):
            current = "projects"
            continue
        if low in ("experience", "work experience", "internships", "internship experience"):
            current = "experience"
            continue
        if low in ("skills", "technical skills", "core competencies"):
            current = "summary"
            continue
        if low in ("certifications", "achievements", "awards"):
            current = "certifications"
            continue
        sections[current].append(line)

    return {
        "header": {
            "full_name": profile.full_name if profile else (lines[0] if lines else user.email),
            "email": user.email,
            "phone": profile.phone if profile else "",
            "location": ", ".join(profile.preferred_locations or []) if profile else "",
        },
        "summary": " ".join(sections["summary"][:4]) if sections["summary"] else (
            f"{profile.degree if profile else 'Engineering'} graduate specializing in {', '.join(skills[:5]) or 'software engineering'}."
        ),
        "skills": skills,
        "education": sections["education"][:6] or (
            [f"{profile.degree} in {profile.branch}, {profile.college_name} ({profile.graduation_year})"]
            if profile and profile.degree
            else []
        ),
        "projects": sections["projects"][:8],
        "experience": sections["experience"][:8],
        "certifications": sections["certifications"][:5],
    }


def upload_resume(db: Session, user: User, file: UploadFile, content: bytes, title: Optional[str] = None) -> Resume:
    raw_text = extract_text_from_upload(file, content)
    if len(raw_text) < 40:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract readable text from the uploaded file. Ensure it is not a scanned image-only PDF.",
        )

    existing_count = db.query(Resume).filter(Resume.user_id == user.id).count()
    db.query(Resume).filter(Resume.user_id == user.id).update({"is_active": False})

    parsed = parse_resume_structure(raw_text, user)
    ext = (file.filename or "resume.pdf").rsplit(".", 1)[-1].lower()
    resume = Resume(
        user_id=user.id,
        version_number=existing_count + 1,
        title=title or (file.filename or f"Resume v{existing_count + 1}"),
        original_filename=file.filename or "resume.pdf",
        file_type=ext,
        raw_text=raw_text,
        parsed_data=parsed,
        template_name="executive_navy",
        is_active=True,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    log_activity(db, user.id, "resume_uploaded", f"Uploaded {resume.original_filename} (v{resume.version_number})")
    return resume


def analyze_resume(db: Session, user: User, resume: Resume) -> ResumeAnalysis:
    text = resume.raw_text
    parsed = resume.parsed_data or parse_resume_structure(text, user)
    extracted_skills = extract_skills_from_text(text)
    target_role = (user.profile.target_career if user.profile else "") or "Software Engineer"
    expected = ROLE_EXPECTED_SKILLS.get(target_role, ROLE_EXPECTED_SKILLS["Software Engineer"])
    missing_keywords = [kw for kw in expected if kw.lower() not in {s.lower() for s in extracted_skills}]

    # Quantifiable metrics check
    metrics_matches = re.findall(r"\b\d+(?:\.\d+)?%|\b\d+\s*(?:ms|sec|users|requests|projects|x)\b", text.lower())
    word_count = len(text.split())

    skills_score = min(100.0, round(35.0 + len(extracted_skills) * 6.5, 1))
    project_lines = parsed.get("projects") or []
    project_score = min(100.0, round(30.0 + len(project_lines) * 12.0 + min(len(metrics_matches), 4) * 6.0, 1))
    exp_lines = parsed.get("experience") or []
    experience_score = min(100.0, round(35.0 + len(exp_lines) * 13.0, 1))
    ats_score = min(
        100.0,
        round(
            45.0
            + (15.0 if 250 <= word_count <= 950 else 6.0)
            + (15.0 if parsed.get("education") else 0.0)
            + (15.0 if len(extracted_skills) >= 5 else 6.0)
            + (10.0 if metrics_matches else 2.0),
            1,
        ),
    )
    overall_score = round((ats_score * 0.3 + skills_score * 0.25 + project_score * 0.25 + experience_score * 0.2), 1)

    issues: List[Dict[str, Any]] = []
    if missing_keywords:
        issues.append(
            {
                "id": "issue-skills-gap",
                "section": "Technical Skills",
                "problem": f"Your resume does not sufficiently highlight {', '.join(missing_keywords[:3])} expected for {target_role} roles.",
                "suggestion": f"Integrate verified skills ({', '.join(missing_keywords[:4])}) into your skills matrix and project descriptions where applicable.",
                "priority": "high",
            }
        )
    if len(metrics_matches) < 2:
        issues.append(
            {
                "id": "issue-quantified-impact",
                "section": "Projects & Experience",
                "problem": "Project and internship descriptions lack measurable impact metrics (latency, accuracy, scale, or percentages).",
                "suggestion": "Rewrite key bullets using action verbs and measurable results (e.g., 'Reduced API response time by 35% across 10k requests').",
                "priority": "high",
            }
        )
    if not project_lines:
        issues.append(
            {
                "id": "issue-projects-section",
                "section": "Projects",
                "problem": "No clearly labeled Projects section was detected by ATS parsing.",
                "suggestion": "Add a dedicated 'Projects' heading with 2-3 technical projects detailing architecture, stack, and outcomes.",
                "priority": "medium",
            }
        )
    if word_count < 200 or word_count > 1000:
        issues.append(
            {
                "id": "issue-length-readability",
                "section": "Formatting & Length",
                "problem": f"Resume length ({word_count} words) falls outside the optimal 250-850 word ATS sweet spot.",
                "suggestion": "Keep the resume concise at 1 page for freshers (350-650 words) with standard section headings.",
                "priority": "medium",
            }
        )

    # Optional LLM enrichment when key is configured
    llm_result = call_llm_json(
        "You are an expert ATS resume reviewer. Return JSON with keys: additional_issue (object with id, section, problem, suggestion, priority) and improved_summary (string).",
        f"Target role: {target_role}\nResume text:\n{text[:3000]}",
    )
    improved_summary = parsed.get("summary", "")
    if llm_result:
        add_issue = llm_result.get("additional_issue")
        if isinstance(add_issue, dict) and add_issue.get("problem"):
            add_issue.setdefault("id", "issue-ai-review")
            add_issue.setdefault("section", "Overall Positioning")
            add_issue.setdefault("priority", "medium")
            issues.append(add_issue)
        if llm_result.get("improved_summary"):
            improved_summary = str(llm_result["improved_summary"])

    # Build proposed improved resume (ONLY applied if user clicks Accept Changes)
    proposed = {
        "header": parsed.get("header", {}),
        "summary": (
            improved_summary
            if improved_summary
            else f"Results-driven {target_role} candidate skilled in {', '.join((extracted_skills + missing_keywords[:2])[:6])}."
        ),
        "skills": list(dict.fromkeys(extracted_skills + missing_keywords[:3])),
        "education": parsed.get("education", []),
        "projects": parsed.get("projects") or [
            f"Built end-to-end {target_role} capstone using {', '.join(extracted_skills[:3]) or 'Python & SQL'} with automated tests and measurable performance benchmarks."
        ],
        "experience": [
            (line if re.search(r"\d", line) else f"{line} (quantified outcome & technical ownership)")
            for line in (parsed.get("experience") or [])
        ],
        "certifications": parsed.get("certifications", []),
    }

    edu_analysis = {
        "detected": bool(parsed.get("education")),
        "entries": parsed.get("education", []),
        "recommendation": (
            "Education section is well-structured for ATS parsing."
            if parsed.get("education")
            else "Add degree, institution name, graduation year, and CGPA/percentage under an 'Education' heading."
        ),
    }

    analysis = ResumeAnalysis(
        resume_id=resume.id,
        user_id=user.id,
        overall_score=overall_score,
        ats_score=ats_score,
        skills_score=skills_score,
        project_score=project_score,
        experience_score=experience_score,
        education_analysis=edu_analysis,
        extracted_skills=extracted_skills,
        missing_keywords=missing_keywords,
        issues=issues,
        proposed_resume_data=proposed,
        status="pending_review",
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)
    log_activity(db, user.id, "resume_analyzed", f"ATS score {ats_score}% on {resume.title}")
    create_notification(
        db,
        user.id,
        "resume",
        "Resume Analysis Ready",
        f"Your resume scored {overall_score}/100 (ATS: {ats_score}%). Review suggested improvements and accept or reject changes.",
        "/resume",
    )
    return analysis


def apply_resume_decision(
    db: Session,
    user: User,
    resume: Resume,
    analysis_id: str,
    decision: str,
    template_name: Optional[str] = None,
) -> Dict[str, Any]:
    analysis = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.id == analysis_id, ResumeAnalysis.resume_id == resume.id, ResumeAnalysis.user_id == user.id)
        .first()
    )
    if not analysis:
        raise HTTPException(status_code=404, detail="Resume analysis record not found.")

    if decision == "reject":
        analysis.status = "rejected"
        db.commit()
        db.refresh(analysis)
        log_activity(db, user.id, "resume_changes_rejected", f"Preserved original {resume.title}")
        return {"status": "rejected", "resume": resume, "analysis": analysis}

    # Accept: create a NEW version so the original resume is preserved unmodified
    analysis.status = "accepted"
    proposed = analysis.proposed_resume_data or resume.parsed_data
    next_ver = db.query(Resume).filter(Resume.user_id == user.id).count() + 1
    db.query(Resume).filter(Resume.user_id == user.id).update({"is_active": False})

    regenerated_text = _render_plain_text_from_parsed(proposed)
    new_resume = Resume(
        user_id=user.id,
        version_number=next_ver,
        title=f"{resume.title} (AI Improved v{next_ver})",
        original_filename=resume.original_filename,
        file_type="generated",
        raw_text=regenerated_text,
        parsed_data=proposed,
        template_name=template_name or resume.template_name,
        is_active=True,
        parent_resume_id=resume.id,
    )
    db.add(new_resume)
    db.commit()
    db.refresh(new_resume)
    db.refresh(analysis)
    log_activity(db, user.id, "resume_changes_accepted", f"Created improved resume version v{next_ver}")
    return {"status": "accepted", "resume": new_resume, "analysis": analysis}


def _render_plain_text_from_parsed(data: Dict[str, Any]) -> str:
    header = data.get("header") or {}
    lines = [
        header.get("full_name", ""),
        f"{header.get('email', '')} | {header.get('phone', '')} | {header.get('location', '')}".strip(" |"),
        "",
        "SUMMARY",
        data.get("summary", ""),
        "",
        "TECHNICAL SKILLS",
        ", ".join(data.get("skills") or []),
        "",
        "EDUCATION",
        *([str(x) for x in (data.get("education") or [])]),
        "",
        "PROJECTS",
        *([f"- {x}" for x in (data.get("projects") or [])]),
        "",
        "EXPERIENCE",
        *([f"- {x}" for x in (data.get("experience") or [])]),
    ]
    return "\n".join(lines).strip()


def generate_resume_pdf_bytes(resume: Resume) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=LETTER, topMargin=42, bottomMargin=42, leftMargin=46, rightMargin=46)
    styles = getSampleStyleSheet()

    accent = {
        "executive_navy": colors.HexColor("#1e3a8a"),
        "modern_tech": colors.HexColor("#6d28d9"),
        "ats_minimal": colors.HexColor("#111827"),
    }.get(resume.template_name, colors.HexColor("#1e3a8a"))

    name_style = ParagraphStyle("Name", parent=styles["Heading1"], fontSize=18, textColor=accent, spaceAfter=4)
    meta_style = ParagraphStyle("Meta", parent=styles["Normal"], fontSize=9.5, textColor=colors.HexColor("#475569"), spaceAfter=12)
    sec_style = ParagraphStyle("Section", parent=styles["Heading2"], fontSize=11.5, textColor=accent, spaceBefore=10, spaceAfter=4)
    body_style = ParagraphStyle("Body", parent=styles["Normal"], fontSize=10, leading=14, spaceAfter=4)

    data = resume.parsed_data or {}
    header = data.get("header") or {}
    story = [
        Paragraph(str(header.get("full_name") or resume.title), name_style),
        Paragraph(f"{header.get('email', '')}  |  {header.get('phone', '')}  |  {header.get('location', '')}", meta_style),
    ]

    def add_section(heading: str, items: Any):
        if not items:
            return
        story.append(Paragraph(heading, sec_style))
        if isinstance(items, str):
            story.append(Paragraph(items, body_style))
        elif isinstance(items, list):
            for item in items:
                story.append(Paragraph(f"• {item}", body_style))
        story.append(Spacer(1, 4))

    add_section("PROFESSIONAL SUMMARY", data.get("summary", ""))
    add_section("TECHNICAL SKILLS", ", ".join(data.get("skills") or []))
    add_section("EDUCATION", data.get("education") or [])
    add_section("PROJECTS", data.get("projects") or [])
    add_section("EXPERIENCE & INTERNSHIPS", data.get("experience") or [])
    add_section("CERTIFICATIONS", data.get("certifications") or [])

    doc.build(story)
    return buffer.getvalue()

