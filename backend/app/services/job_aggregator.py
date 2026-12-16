import hashlib
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
from bs4 import BeautifulSoup
from sqlalchemy.orm import Session
from tenacity import retry, stop_after_attempt, wait_exponential

from app.core.config import get_settings
from app.core.logging import logger
from app.models.company import Company
from app.models.job import Job
from app.models.notification import AggregationLog
from app.services.fraud_service import analyze_job_for_fraud
from app.services.matching_service import extract_skills_from_text

settings = get_settings()

# Public Greenhouse boards for legitimate engineering employers (real live data, zero fabrication)
PUBLIC_GREENHOUSE_BOARDS = [
    ("Stripe", "stripe"),
    ("Databricks", "databricks"),
    ("GitLab", "gitlab"),
    ("Coinbase", "coinbase"),
    ("Cloudflare", "cloudflare"),
]


def _compute_dedup_hash(company_name: str, title: str, official_url: str) -> str:
    canonical = f"{company_name.strip().lower()}|{title.strip().lower()}|{official_url.strip().lower()}"
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _clean_html(raw_html: str) -> str:
    if not raw_html:
        return ""
    soup = BeautifulSoup(raw_html, "html.parser")
    text = soup.get_text(separator=" ", strip=True)
    return " ".join(text.split())[:6000]


def _classify_job(title: str, description: str, raw_type: str = "") -> Dict[str, Any]:
    combined = f"{title} {raw_type} {description[:500]}".lower()
    is_intern = "intern" in combined or "trainee" in combined or "apprentice" in combined
    if is_intern:
        job_type = "internship"
    elif "part-time" in combined or "part time" in combined:
        job_type = "part_time"
    elif "contract" in combined or "freelance" in combined:
        job_type = "contract"
    else:
        job_type = "full_time"

    exp_level = "Fresher / Entry Level"
    if any(k in combined for k in ["senior", "staff", "principal", "lead", "5+ years", "4+ years", "3+ years"]):
        exp_level = "Experienced"
    elif any(k in combined for k in ["intern", "fresher", "junior", "entry", "graduate", "new grad", "0-1", "0-2"]):
        exp_level = "Fresher / Entry Level"

    intern_cat = None
    if job_type == "internship":
        if any(k in combined for k in ["ai", "ml", "machine learning", "llm", "deep learning"]):
            intern_cat = "AI/ML"
        elif any(k in combined for k in ["data science", "analytics", "data analyst"]):
            intern_cat = "Data Science"
        elif any(k in combined for k in ["frontend", "web", "react", "full stack", "fullstack"]):
            intern_cat = "Web Development"
        else:
            intern_cat = "Software Engineering"

    return {
        "job_type": job_type,
        "experience_level": exp_level,
        "internship_category": intern_cat,
    }


def _parse_iso_datetime(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        cleaned = value.replace("Z", "+00:00")
        dt = datetime.fromisoformat(cleaned)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        return None


@retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=1, max=3), reraise=True)
def _fetch_json(url: str, params: Optional[Dict[str, Any]] = None) -> Any:
    headers = {"User-Agent": "JobSphereAI-Aggregator/1.0 (+https://jobsphere.ai)"}
    with httpx.Client(timeout=15.0, follow_redirects=True) as client:
        resp = client.get(url, params=params, headers=headers)
        resp.raise_for_status()
        return resp.json()


def verify_application_url(url: str) -> str:
    """Verify that the original employer application link is reachable (not 404/410)."""
    headers = {"User-Agent": "JobSphereAI-LinkVerifier/1.0"}
    try:
        with httpx.Client(timeout=8.0, follow_redirects=True) as client:
            resp = client.head(url, headers=headers)
            if resp.status_code in (405, 403):
                resp = client.get(url, headers=headers)
            if resp.status_code in (404, 410):
                return "expired"
            if 200 <= resp.status_code < 400:
                return "verified"
            return "unverified"
    except Exception:
        return "unverified"


def _upsert_external_job(db: Session, item: Dict[str, Any]) -> str:
    dedup_hash = _compute_dedup_hash(item["company_name"], item["title"], item["official_url"])
    now = datetime.now(timezone.utc)

    company = (
        db.query(Company)
        .filter(Company.name.ilike(f"%{item['company_name'].strip()}%"))
        .first()
    )

    fraud_score, fraud_flags = analyze_job_for_fraud(
        company_name=item["company_name"],
        title=item["title"],
        description=item["description"],
        official_url=item["official_url"],
        salary_or_stipend=item.get("salary_or_stipend", ""),
    )

    verification_status = "flagged" if fraud_score >= 0.45 else "verified"
    is_approved = fraud_score < 0.45

    existing = db.query(Job).filter(Job.dedup_hash == dedup_hash).first()
    if existing:
        existing.last_verified_at = now
        existing.description = item["description"] or existing.description
        existing.required_skills = item["required_skills"] or existing.required_skills
        if existing.deadline and existing.deadline.replace(tzinfo=timezone.utc) < now:
            existing.verification_status = "expired"
        elif fraud_score >= 0.45:
            existing.verification_status = "flagged"
            existing.fraud_score = fraud_score
            existing.fraud_flags = fraud_flags
            existing.is_approved = False
        return "updated"

    job = Job(
        external_id=item.get("external_id"),
        dedup_hash=dedup_hash,
        company_id=company.id if company else None,
        company_name=item["company_name"][:200],
        title=item["title"][:300],
        description=item["description"],
        required_skills=item["required_skills"],
        education_qualification=item.get("education_qualification") or "Not specified by source",
        experience_level=item["experience_level"],
        experience_years=item.get("experience_years") or "Not specified",
        salary_or_stipend=item.get("salary_or_stipend") or "Not disclosed by employer",
        location=item.get("location") or "Remote / Global",
        is_remote=bool(item.get("is_remote", False)),
        job_type=item["job_type"],
        internship_category=item.get("internship_category"),
        is_paid=item.get("is_paid"),
        duration=item.get("duration"),
        deadline=item.get("deadline"),
        official_url=item["official_url"][:1000],
        source_platform=item["source_platform"],
        posted_at=item.get("posted_at") or now,
        last_verified_at=now,
        verification_status=verification_status,
        fraud_score=fraud_score,
        fraud_flags=fraud_flags,
        is_approved=is_approved,
    )
    db.add(job)
    return "flagged" if verification_status == "flagged" else "added"


def _fetch_remotive() -> List[Dict[str, Any]]:
    data = _fetch_json("https://remotive.com/api/remote-jobs", params={"limit": 35})
    results = []
    for raw in data.get("jobs", []):
        desc = _clean_html(raw.get("description", ""))
        title = raw.get("title", "").strip()
        company = raw.get("company_name", "").strip()
        url = raw.get("url", "").strip()
        if not title or not company or not url:
            continue
        cls = _classify_job(title, desc, raw.get("job_type", ""))
        skills = extract_skills_from_text(f"{title} {' '.join(raw.get('tags') or [])} {desc}")
        results.append(
            {
                "external_id": f"remotive:{raw.get('id')}",
                "company_name": company,
                "title": title,
                "description": desc,
                "required_skills": skills,
                "experience_level": cls["experience_level"],
                "salary_or_stipend": raw.get("salary") or "Not disclosed by employer",
                "location": raw.get("candidate_required_location") or "Remote",
                "is_remote": True,
                "job_type": cls["job_type"],
                "internship_category": cls["internship_category"],
                "official_url": url,
                "source_platform": "Remotive Public API",
                "posted_at": _parse_iso_datetime(raw.get("publication_date")),
            }
        )
    return results


def _fetch_arbeitnow() -> List[Dict[str, Any]]:
    data = _fetch_json("https://www.arbeitnow.com/api/job-board-api")
    results = []
    for raw in (data.get("data") or [])[:35]:
        desc = _clean_html(raw.get("description", ""))
        title = (raw.get("title") or "").strip()
        company = (raw.get("company_name") or "").strip()
        url = (raw.get("url") or "").strip()
        if not title or not company or not url:
            continue
        cls = _classify_job(title, desc, " ".join(raw.get("job_types") or []))
        skills = extract_skills_from_text(f"{title} {' '.join(raw.get('tags') or [])} {desc}")
        posted_ts = raw.get("created_at")
        posted_at = datetime.fromtimestamp(posted_ts, tz=timezone.utc) if isinstance(posted_ts, (int, float)) else None
        results.append(
            {
                "external_id": f"arbeitnow:{raw.get('slug')}",
                "company_name": company,
                "title": title,
                "description": desc,
                "required_skills": skills,
                "experience_level": cls["experience_level"],
                "salary_or_stipend": "Not disclosed by employer",
                "location": raw.get("location") or "Global",
                "is_remote": bool(raw.get("remote")),
                "job_type": cls["job_type"],
                "internship_category": cls["internship_category"],
                "official_url": url,
                "source_platform": "Arbeitnow Job Board API",
                "posted_at": posted_at,
            }
        )
    return results


def _fetch_jobicy() -> List[Dict[str, Any]]:
    data = _fetch_json("https://jobicy.com/api/v2/remote-jobs", params={"count": 25})
    results = []
    for raw in data.get("jobs") or []:
        desc = _clean_html(raw.get("jobDescription", "") or raw.get("jobExcerpt", ""))
        title = (raw.get("jobTitle") or "").strip()
        company = (raw.get("companyName") or "").strip()
        url = (raw.get("url") or "").strip()
        if not title or not company or not url:
            continue
        raw_type = " ".join(raw.get("jobType") or []) if isinstance(raw.get("jobType"), list) else str(raw.get("jobType") or "")
        cls = _classify_job(title, desc, f"{raw_type} {raw.get('jobLevel', '')}")
        skills = extract_skills_from_text(f"{title} {desc}")
        sal_min = raw.get("annualSalaryMin")
        sal_max = raw.get("annualSalaryMax")
        curr = raw.get("salaryCurrency") or ""
        salary_str = f"{curr} {sal_min}-{sal_max}".strip() if sal_min and sal_max else "Not disclosed by employer"
        results.append(
            {
                "external_id": f"jobicy:{raw.get('id')}",
                "company_name": company,
                "title": title,
                "description": desc,
                "required_skills": skills,
                "experience_level": cls["experience_level"],
                "salary_or_stipend": salary_str,
                "location": raw.get("jobGeo") or "Remote",
                "is_remote": True,
                "job_type": cls["job_type"],
                "internship_category": cls["internship_category"],
                "official_url": url,
                "source_platform": "Jobicy Public API",
                "posted_at": _parse_iso_datetime(raw.get("pubDate")),
            }
        )
    return results


def _fetch_greenhouse_boards() -> List[Dict[str, Any]]:
    results = []
    for company_name, board_token in PUBLIC_GREENHOUSE_BOARDS:
        try:
            data = _fetch_json(
                f"https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs",
                params={"content": "true"},
            )
            for raw in (data.get("jobs") or [])[:12]:
                title = (raw.get("title") or "").strip()
                url = (raw.get("absolute_url") or "").strip()
                desc = _clean_html(raw.get("content", "")) or f"Official {company_name} career opening for {title}."
                loc = ((raw.get("location") or {}).get("name") or "Multiple Locations").strip()
                if not title or not url:
                    continue
                cls = _classify_job(title, desc)
                skills = extract_skills_from_text(f"{title} {desc}")
                results.append(
                    {
                        "external_id": f"greenhouse:{board_token}:{raw.get('id')}",
                        "company_name": company_name,
                        "title": title,
                        "description": desc,
                        "required_skills": skills,
                        "experience_level": cls["experience_level"],
                        "salary_or_stipend": "Not disclosed by employer",
                        "location": loc,
                        "is_remote": "remote" in loc.lower(),
                        "job_type": cls["job_type"],
                        "internship_category": cls["internship_category"],
                        "official_url": url,
                        "source_platform": f"Greenhouse Official Board ({company_name})",
                        "posted_at": _parse_iso_datetime(raw.get("updated_at")),
                    }
                )
        except Exception as exc:
            logger.warning("Greenhouse board %s fetch failed: %s", board_token, exc)
    return results


def expire_outdated_jobs(db: Session) -> int:
    now = datetime.now(timezone.utc)
    jobs = db.query(Job).filter(Job.deadline.isnot(None), Job.verification_status != "expired").all()
    expired_count = 0
    for job in jobs:
        dl = job.deadline
        if dl and dl.tzinfo is None:
            dl = dl.replace(tzinfo=timezone.utc)
        if dl and dl < now:
            job.verification_status = "expired"
            expired_count += 1
    if expired_count:
        db.commit()
    return expired_count


def run_job_aggregation(db: Session) -> List[AggregationLog]:
    """Fetch jobs from permitted public APIs & company boards, deduplicate, check fraud & deadlines."""
    sources = [
        ("Remotive Public API", _fetch_remotive),
        ("Arbeitnow Job Board API", _fetch_arbeitnow),
        ("Jobicy Public API", _fetch_jobicy),
        ("Greenhouse Official Company Boards", _fetch_greenhouse_boards),
    ]
    logs: List[AggregationLog] = []
    expired_count = expire_outdated_jobs(db)

    for source_name, fetcher in sources:
        started_at = datetime.now(timezone.utc)
        fetched = added = updated = flagged = 0
        status_str = "success"
        err_msg = None
        try:
            items = fetcher()
            fetched = len(items)
            for item in items:
                outcome = _upsert_external_job(db, item)
                if outcome == "added":
                    added += 1
                elif outcome == "updated":
                    updated += 1
                elif outcome == "flagged":
                    flagged += 1
            db.commit()
        except Exception as exc:
            db.rollback()
            status_str = "failed"
            err_msg = str(exc)
            logger.warning("Aggregation failed for %s: %s", source_name, exc)

        log_row = AggregationLog(
            source_name=source_name,
            status=status_str,
            jobs_fetched=fetched,
            jobs_added=added,
            jobs_updated=updated,
            jobs_expired=expired_count,
            jobs_flagged=flagged,
            error_message=err_msg,
            started_at=started_at,
            finished_at=datetime.now(timezone.utc),
        )
        db.add(log_row)
        db.commit()
        db.refresh(log_row)
        logs.append(log_row)
        expired_count = 0

    return logs


def ensure_initial_jobs_seeded(db: Session) -> None:
    """Fast bootstrap of verified live jobs when starting with an empty database."""
    import os

    if os.environ.get("SKIP_INITIAL_JOB_SEED") == "true":
        return
    if db.query(Job).count() > 0:
        return
    try:
        items = _fetch_remotive()[:12]
        for item in items:
            _upsert_external_job(db, item)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.warning("Initial fast job bootstrap skipped: %s", exc)

