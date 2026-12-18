from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Tuple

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
from app.services.job_classifier import (
    classify_job,
    compute_dedup_hash,
    compute_url_hash,
    detect_is_paid,
    infer_company_logo_url,
    is_india_or_remote_eligible,
    normalize_application_url,
    parse_india_location,
)
from app.services.matching_service import extract_skills_from_text

settings = get_settings()

# Official Public Greenhouse Career Boards (verified India-hiring & remote engineering companies)
PUBLIC_GREENHOUSE_BOARDS: List[Tuple[str, str]] = [
    ("Groww", "groww"),
    ("Razorpay", "razorpaysoftwareprivatelimited"),
    ("TrueFoundry", "truefoundry"),
    ("Rubrik", "rubrik"),
    ("Stripe", "stripe"),
    ("Databricks", "databricks"),
    ("GitLab", "gitlab"),
    ("Coinbase", "coinbase"),
    ("MongoDB", "mongodb"),
    ("Elastic", "elastic"),
    ("Twilio", "twilio"),
    ("Figma", "figma"),
    ("Anthropic", "anthropic"),
    ("Scale AI", "scaleai"),
    ("Druva", "druva"),
    ("Airbnb", "airbnb"),
    ("Okta", "okta"),
    ("Zscaler", "zscaler"),
    ("InMobi", "inmobi"),
    ("Mixpanel", "mixpanel"),
    ("DataDog", "datadog"),
    ("LaunchDarkly", "launchdarkly"),
    ("HackerRank", "hackerrank"),
    ("Fivetran", "fivetran"),
    ("Netskope", "netskope"),
    ("Commvault", "commvault"),
    ("Observe.AI", "observeai"),
    ("Together AI", "togetherai"),
]

# Official Public Lever Career Boards
PUBLIC_LEVER_BOARDS: List[Tuple[str, str]] = [
    ("Paytm", "paytm"),
    ("Meesho", "meesho"),
    ("CRED", "cred"),
    ("Mindtickle", "mindtickle"),
    ("Hevo Data", "hevodata"),
    ("FamPay", "fampay"),
    ("Pocket FM", "pocketfm"),
    ("Zeta", "zeta"),
    ("Dozee", "dozee"),
]

# Official Public Ashby Career Boards
PUBLIC_ASHBY_BOARDS: List[Tuple[str, str]] = [
    ("Sarvam AI", "sarvam"),
    ("Tekion", "tekion"),
    ("SigNoz", "signoz"),
    ("Snowflake", "snowflake"),
    ("OpenAI", "openai"),
    ("Supabase", "supabase"),
    ("Composio", "composio"),
    ("Anyscale", "anyscale"),
    ("ClickHouse", "clickhouse"),
    ("Modal", "modal"),
    ("Headout", "headout"),
    ("Apollo", "apollo"),
    ("ElevenLabs", "elevenlabs"),
    ("Cohere", "cohere"),
    ("Zapier", "zapier"),
    ("Notion", "notion"),
]

# Official Public SmartRecruiters Career Boards (filtered by country=in)
PUBLIC_SMARTRECRUITERS_BOARDS: List[Tuple[str, str]] = [
    ("Swiggy", "swiggy"),
    ("Bosch India", "BoschGroup"),
    ("Freshworks", "freshworks"),
    ("ixigo", "ixigo"),
    ("Shipsy", "shipsy"),
    ("Unacademy", "unacademy"),
    ("Upstox", "upstox"),
    ("Cars24", "cars24"),
    ("NoBroker", "nobroker"),
    ("Western Digital", "WesternDigital"),
]

HTTP_HEADERS = {"User-Agent": "JobSphereAI-Aggregator/2.0 (+https://jobsphere.ai)"}


def _clean_html(raw_html: str) -> str:
    if not raw_html:
        return ""
    soup = BeautifulSoup(raw_html, "html.parser")
    text = soup.get_text(separator=" ", strip=True)
    return " ".join(text.split())[:6000]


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


@retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=1, max=2), reraise=True)
def _fetch_json(url: str, params: Optional[Dict[str, Any]] = None, headers: Optional[Dict[str, str]] = None) -> Any:
    req_headers = {**HTTP_HEADERS, **(headers or {})}
    with httpx.Client(timeout=12.0, follow_redirects=True) as client:
        resp = client.get(url, params=params, headers=req_headers)
        resp.raise_for_status()
        return resp.json()


def verify_application_url(url: str) -> str:
    """Verify that the original employer application link is reachable (not 404/410)."""
    headers = {"User-Agent": "JobSphereAI-LinkVerifier/2.0"}
    try:
        with httpx.Client(timeout=8.0, follow_redirects=True) as client:
            resp = client.head(url, headers=headers)
            if resp.status_code in (405, 403, 501):
                resp = client.get(url, headers=headers)
            if resp.status_code in (404, 410):
                return "expired"
            if 200 <= resp.status_code < 400:
                return "verified"
            return "unverified"
    except Exception:
        return "unverified"


def _build_job_item(
    *,
    external_id: str,
    company_name: str,
    title: str,
    description: str,
    raw_location: str,
    official_url: str,
    source_platform: str,
    raw_type: str = "",
    workplace_type: str = "",
    is_remote_hint: bool = False,
    salary_or_stipend: str = "Not disclosed by employer",
    posted_at: Optional[datetime] = None,
    deadline: Optional[datetime] = None,
    extra_skill_tags: Optional[List[str]] = None,
    duration: Optional[str] = None,
    education_qualification: Optional[str] = None,
) -> Dict[str, Any]:
    loc_info = parse_india_location(raw_location, is_remote_hint=is_remote_hint, workplace_type=workplace_type)
    cls = classify_job(title, description, raw_type=raw_type)
    skill_text = f"{title} {' '.join(extra_skill_tags or [])} {description}"
    skills = extract_skills_from_text(skill_text)
    sal_clean = (salary_or_stipend or "").strip() or "Not disclosed by employer"
    is_paid = detect_is_paid(sal_clean, description, cls["job_type"])
    clean_url = normalize_application_url(official_url) or official_url.strip()

    return {
        "external_id": external_id,
        "company_name": company_name.strip(),
        "company_logo_url": infer_company_logo_url(company_name, clean_url),
        "title": title.strip(),
        "description": description.strip() or f"Official {company_name} opportunity for {title}.",
        "required_skills": skills,
        "education_qualification": education_qualification or "Not specified by source",
        "experience_level": cls["experience_level"],
        "salary_or_stipend": sal_clean[:160],
        "location": loc_info["location"],
        "state": loc_info["state"],
        "city": loc_info["city"],
        "work_mode": loc_info["work_mode"],
        "is_remote": loc_info["is_remote"],
        "job_type": cls["job_type"],
        "job_category": cls["job_category"],
        "internship_category": cls["internship_category"],
        "is_paid": is_paid,
        "duration": duration,
        "deadline": deadline,
        "official_url": clean_url,
        "source_platform": source_platform,
        "posted_at": posted_at,
    }


def _upsert_external_job(
    db: Session,
    item: Dict[str, Any],
    company_map: Optional[Dict[str, str]] = None,
) -> str:
    dedup_hash = compute_dedup_hash(item["company_name"], item["title"], item["official_url"])
    url_hash = compute_url_hash(item["official_url"])
    now = datetime.now(timezone.utc)

    comp_id: Optional[str] = None
    cname_lower = item["company_name"].strip().lower()
    if company_map is not None:
        for k, cid in company_map.items():
            if k in cname_lower or cname_lower in k:
                comp_id = cid
                break
    else:
        company = (
            db.query(Company)
            .filter(Company.name.ilike(f"%{item['company_name'].strip()}%"))
            .first()
        )
        comp_id = company.id if company else None

    fraud_score, fraud_flags = analyze_job_for_fraud(
        company_name=item["company_name"],
        title=item["title"],
        description=item["description"],
        official_url=item["official_url"],
        salary_or_stipend=item.get("salary_or_stipend", ""),
    )

    verification_status = "flagged" if fraud_score >= 0.45 else "verified"
    is_approved = fraud_score < 0.45

    existing = (
        db.query(Job)
        .filter((Job.dedup_hash == dedup_hash) | (Job.url_hash == url_hash))
        .first()
    )
    if existing:
        existing.last_verified_at = now
        existing.updated_at = now
        existing.url_hash = url_hash
        existing.title = item["title"][:300]
        existing.description = item["description"] or existing.description
        existing.required_skills = item["required_skills"] or existing.required_skills
        existing.location = item.get("location") or existing.location
        existing.state = item.get("state") or existing.state
        existing.city = item.get("city") or existing.city
        existing.work_mode = item.get("work_mode") or existing.work_mode
        existing.is_remote = bool(item.get("is_remote", existing.is_remote))
        existing.job_type = item["job_type"]
        existing.job_category = item.get("job_category") or existing.job_category
        existing.internship_category = item.get("internship_category")
        existing.is_paid = item.get("is_paid") if item.get("is_paid") is not None else existing.is_paid
        existing.company_logo_url = item.get("company_logo_url") or existing.company_logo_url
        if item.get("salary_or_stipend") and item["salary_or_stipend"] != "Not disclosed by employer":
            existing.salary_or_stipend = item["salary_or_stipend"]
        if existing.deadline:
            dl = existing.deadline if existing.deadline.tzinfo else existing.deadline.replace(tzinfo=timezone.utc)
            if dl < now:
                existing.verification_status = "expired"
                existing.is_active = False
                return "updated"
        if fraud_score >= 0.45:
            existing.verification_status = "flagged"
            existing.fraud_score = fraud_score
            existing.fraud_flags = fraud_flags
            existing.is_approved = False
            existing.is_active = False
        else:
            existing.verification_status = "verified"
            existing.is_approved = True
            existing.is_active = True
        return "updated"

    job = Job(
        external_id=item.get("external_id"),
        dedup_hash=dedup_hash,
        url_hash=url_hash,
        company_id=comp_id,
        company_name=item["company_name"][:200],
        company_logo_url=item.get("company_logo_url"),
        title=item["title"][:300],
        description=item["description"],
        required_skills=item["required_skills"],
        education_qualification=item.get("education_qualification") or "Not specified by source",
        experience_level=item["experience_level"],
        experience_years=item.get("experience_years") or "Not specified",
        salary_or_stipend=item.get("salary_or_stipend") or "Not disclosed by employer",
        location=item.get("location") or "Remote / India",
        state=item.get("state"),
        city=item.get("city"),
        work_mode=item.get("work_mode") or "onsite",
        is_remote=bool(item.get("is_remote", False)),
        job_type=item["job_type"],
        job_category=item.get("job_category"),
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
        is_active=is_approved,
    )
    db.add(job)
    return "flagged" if verification_status == "flagged" else "added"


def _fetch_single_greenhouse(company_name: str, board_token: str) -> List[Dict[str, Any]]:
    data = _fetch_json(
        f"https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs",
        params={"content": "true"},
    )
    results: List[Dict[str, Any]] = []
    for raw in data.get("jobs") or []:
        title = (raw.get("title") or "").strip()
        url = (raw.get("absolute_url") or "").strip()
        loc = ((raw.get("location") or {}).get("name") or "").strip()
        if not title or not url:
            continue
        if not is_india_or_remote_eligible(loc):
            continue
        desc = _clean_html(raw.get("content", "")) or f"Official {company_name} career opening for {title}."
        results.append(
            _build_job_item(
                external_id=f"greenhouse:{board_token}:{raw.get('id')}",
                company_name=company_name,
                title=title,
                description=desc,
                raw_location=loc,
                official_url=url,
                source_platform=f"Greenhouse ({company_name})",
                posted_at=_parse_iso_datetime(raw.get("updated_at")),
            )
        )
    return results


def _fetch_greenhouse_boards() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(_fetch_single_greenhouse, name, tok): tok for name, tok in PUBLIC_GREENHOUSE_BOARDS}
        for fut in as_completed(futures):
            tok = futures[fut]
            try:
                results.extend(fut.result())
            except Exception as exc:
                logger.warning("Greenhouse board %s fetch failed: %s", tok, exc)
    return results


def _fetch_single_lever(company_name: str, slug: str) -> List[Dict[str, Any]]:
    data = _fetch_json(f"https://api.lever.co/v0/postings/{slug}", params={"mode": "json"})
    if not isinstance(data, list):
        return []
    results: List[Dict[str, Any]] = []
    for raw in data:
        title = (raw.get("text") or "").strip()
        url = (raw.get("hostedUrl") or raw.get("applyUrl") or "").strip()
        cats = raw.get("categories") or {}
        loc = (cats.get("location") or "").strip()
        commitment = (cats.get("commitment") or "").strip()
        workplace = (raw.get("workplaceType") or "").strip()
        if not title or not url:
            continue
        if not is_india_or_remote_eligible(loc, workplace):
            continue
        desc = _clean_html(raw.get("descriptionPlain") or raw.get("description") or "")
        lists_text = " ".join(
            f"{lst.get('text', '')} {_clean_html(lst.get('content', ''))}"
            for lst in (raw.get("lists") or [])
        )
        full_desc = f"{desc} {lists_text}".strip()[:6000]
        created_ms = raw.get("createdAt")
        posted_at = (
            datetime.fromtimestamp(created_ms / 1000.0, tz=timezone.utc)
            if isinstance(created_ms, (int, float))
            else None
        )
        results.append(
            _build_job_item(
                external_id=f"lever:{slug}:{raw.get('id')}",
                company_name=company_name,
                title=title,
                description=full_desc,
                raw_location=loc,
                official_url=url,
                source_platform=f"Lever ({company_name})",
                raw_type=commitment,
                workplace_type=workplace,
                posted_at=posted_at,
                extra_skill_tags=[cats.get("department") or "", cats.get("team") or ""],
            )
        )
    return results


def _fetch_lever_boards() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {pool.submit(_fetch_single_lever, name, slug): slug for name, slug in PUBLIC_LEVER_BOARDS}
        for fut in as_completed(futures):
            slug = futures[fut]
            try:
                results.extend(fut.result())
            except Exception as exc:
                logger.warning("Lever board %s fetch failed: %s", slug, exc)
    return results


def _fetch_single_ashby(company_name: str, slug: str) -> List[Dict[str, Any]]:
    data = _fetch_json(f"https://api.ashbyhq.com/posting-api/job-board/{slug}")
    results: List[Dict[str, Any]] = []
    for raw in data.get("jobs") or []:
        title = (raw.get("title") or "").strip()
        url = (raw.get("jobUrl") or raw.get("applyUrl") or "").strip()
        loc = (raw.get("location") or "").strip()
        is_rem = bool(raw.get("isRemote"))
        workplace = (raw.get("workplaceType") or "").strip()
        if not title or not url:
            continue
        if not is_india_or_remote_eligible(loc, workplace):
            continue
        desc = _clean_html(raw.get("descriptionHtml") or raw.get("descriptionPlain") or "")
        comp = (raw.get("compensation") or {}).get("compensationTierSummary") or "Not disclosed by employer"
        results.append(
            _build_job_item(
                external_id=f"ashby:{slug}:{raw.get('id')}",
                company_name=company_name,
                title=title,
                description=desc or f"Official {company_name} role: {title} ({loc}).",
                raw_location=loc,
                official_url=url,
                source_platform=f"Ashby ({company_name})",
                raw_type=raw.get("employmentType") or "",
                workplace_type=workplace,
                is_remote_hint=is_rem,
                salary_or_stipend=comp,
                posted_at=_parse_iso_datetime(raw.get("publishedAt")),
                extra_skill_tags=[raw.get("department") or "", raw.get("team") or ""],
            )
        )
    return results


def _fetch_ashby_boards() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {pool.submit(_fetch_single_ashby, name, slug): slug for name, slug in PUBLIC_ASHBY_BOARDS}
        for fut in as_completed(futures):
            slug = futures[fut]
            try:
                results.extend(fut.result())
            except Exception as exc:
                logger.warning("Ashby board %s fetch failed: %s", slug, exc)
    return results


def _fetch_single_smartrecruiters(company_name: str, slug: str) -> List[Dict[str, Any]]:
    data = _fetch_json(
        f"https://api.smartrecruiters.com/v1/companies/{slug}/postings",
        params={"country": "in", "limit": 100},
    )
    results: List[Dict[str, Any]] = []
    for raw in data.get("content") or []:
        title = (raw.get("name") or "").strip()
        pid = raw.get("id")
        if not title or not pid:
            continue
        tl = title.lower()
        if tl.startswith("test job") or tl.startswith("dup results") or tl.startswith("mapping test") or "do not apply" in tl:
            continue
        loc_obj = raw.get("location") or {}
        city = (loc_obj.get("city") or "").strip()
        region = (loc_obj.get("region") or "").strip()
        country = (loc_obj.get("country") or "IN").upper()
        loc_parts = [p for p in [city, region, "India" if country == "IN" else country] if p]
        loc_str = ", ".join(loc_parts) or "India"
        is_rem = bool(loc_obj.get("remote"))
        # Candidate-facing official SmartRecruiters application URL
        apply_url = f"https://jobs.smartrecruiters.com/{slug}/{pid}"
        emp_type = ((raw.get("typeOfEmployment") or {}).get("label") or "").strip()
        dept = ((raw.get("department") or {}).get("label") or "").strip()
        func = ((raw.get("function") or {}).get("label") or "").strip()
        exp_lbl = ((raw.get("experienceLevel") or {}).get("label") or "").strip()
        desc = f"{company_name} — {title} in {loc_str}. Department: {dept or 'Engineering'}. Function: {func or 'Technology'}. Experience: {exp_lbl or 'Not specified'}."
        results.append(
            _build_job_item(
                external_id=f"smartrecruiters:{slug}:{pid}",
                company_name=company_name,
                title=title,
                description=desc,
                raw_location=loc_str,
                official_url=apply_url,
                source_platform=f"SmartRecruiters ({company_name})",
                raw_type=f"{emp_type} {exp_lbl}",
                is_remote_hint=is_rem,
                posted_at=_parse_iso_datetime(raw.get("releasedDate")),
                extra_skill_tags=[dept, func],
            )
        )
    return results


def _fetch_smartrecruiters_boards() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {pool.submit(_fetch_single_smartrecruiters, name, slug): slug for name, slug in PUBLIC_SMARTRECRUITERS_BOARDS}
        for fut in as_completed(futures):
            slug = futures[fut]
            try:
                results.extend(fut.result())
            except Exception as exc:
                logger.warning("SmartRecruiters board %s fetch failed: %s", slug, exc)
    return results


def _fetch_remotive() -> List[Dict[str, Any]]:
    data = _fetch_json("https://remotive.com/api/remote-jobs", params={"limit": 100})
    results: List[Dict[str, Any]] = []
    for raw in data.get("jobs", []):
        title = (raw.get("title") or "").strip()
        company = (raw.get("company_name") or "").strip()
        url = (raw.get("url") or "").strip()
        loc = (raw.get("candidate_required_location") or "Worldwide").strip()
        if not title or not company or not url:
            continue
        if not is_india_or_remote_eligible(loc, "remote"):
            continue
        desc = _clean_html(raw.get("description", ""))
        results.append(
            _build_job_item(
                external_id=f"remotive:{raw.get('id')}",
                company_name=company,
                title=title,
                description=desc,
                raw_location=loc,
                official_url=url,
                source_platform="Remotive Public API",
                raw_type=raw.get("job_type", ""),
                workplace_type="remote",
                is_remote_hint=True,
                salary_or_stipend=raw.get("salary") or "Not disclosed by employer",
                posted_at=_parse_iso_datetime(raw.get("publication_date")),
                extra_skill_tags=raw.get("tags") or [],
            )
        )
    return results


def _fetch_arbeitnow() -> List[Dict[str, Any]]:
    data = _fetch_json("https://www.arbeitnow.com/api/job-board-api")
    results: List[Dict[str, Any]] = []
    for raw in (data.get("data") or [])[:60]:
        title = (raw.get("title") or "").strip()
        company = (raw.get("company_name") or "").strip()
        url = (raw.get("url") or "").strip()
        loc = (raw.get("location") or "Remote").strip()
        is_rem = bool(raw.get("remote"))
        if not title or not company or not url:
            continue
        if not (is_india_or_remote_eligible(loc) or is_rem):
            continue
        desc = _clean_html(raw.get("description", ""))
        posted_ts = raw.get("created_at")
        posted_at = datetime.fromtimestamp(posted_ts, tz=timezone.utc) if isinstance(posted_ts, (int, float)) else None
        results.append(
            _build_job_item(
                external_id=f"arbeitnow:{raw.get('slug')}",
                company_name=company,
                title=title,
                description=desc,
                raw_location=loc,
                official_url=url,
                source_platform="Arbeitnow Job Board API",
                raw_type=" ".join(raw.get("job_types") or []),
                workplace_type="remote" if is_rem else "onsite",
                is_remote_hint=is_rem,
                posted_at=posted_at,
                extra_skill_tags=raw.get("tags") or [],
            )
        )
    return results


def _fetch_jobicy() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    seen_ids = set()
    for params in [{"count": 50, "geo": "india"}, {"count": 50, "geo": "apac"}]:
        try:
            data = _fetch_json("https://jobicy.com/api/v2/remote-jobs", params=params)
        except Exception as exc:
            logger.warning("Jobicy %s failed: %s", params, exc)
            continue
        for raw in data.get("jobs") or []:
            jid = raw.get("id")
            if jid in seen_ids:
                continue
            seen_ids.add(jid)
            title = (raw.get("jobTitle") or "").strip()
            company = (raw.get("companyName") or "").strip()
            url = (raw.get("url") or "").strip()
            loc = (raw.get("jobGeo") or "APAC / India Remote").strip()
            if not title or not company or not url:
                continue
            desc = _clean_html(raw.get("jobDescription", "") or raw.get("jobExcerpt", ""))
            raw_type = " ".join(raw.get("jobType") or []) if isinstance(raw.get("jobType"), list) else str(raw.get("jobType") or "")
            sal_min = raw.get("annualSalaryMin")
            sal_max = raw.get("annualSalaryMax")
            curr = raw.get("salaryCurrency") or ""
            salary_str = f"{curr} {sal_min}-{sal_max}".strip() if sal_min and sal_max else "Not disclosed by employer"
            results.append(
                _build_job_item(
                    external_id=f"jobicy:{jid}",
                    company_name=company,
                    title=title,
                    description=desc,
                    raw_location=loc,
                    official_url=url,
                    source_platform="Jobicy India/APAC API",
                    raw_type=f"{raw_type} {raw.get('jobLevel', '')}",
                    workplace_type="remote",
                    is_remote_hint=True,
                    salary_or_stipend=salary_str,
                    posted_at=_parse_iso_datetime(raw.get("pubDate")),
                )
            )
    return results


def _fetch_remoteok() -> List[Dict[str, Any]]:
    data = _fetch_json("https://remoteok.com/api")
    if not isinstance(data, list):
        return []
    results: List[Dict[str, Any]] = []
    for raw in data:
        if not isinstance(raw, dict) or not raw.get("position"):
            continue
        title = (raw.get("position") or "").strip()
        company = (raw.get("company") or "").strip()
        url = (raw.get("apply_url") or raw.get("url") or "").strip()
        loc = (raw.get("location") or "Worldwide").strip()
        if not title or not company or not url:
            continue
        if not is_india_or_remote_eligible(loc, "remote"):
            continue
        desc = _clean_html(raw.get("description") or "")
        sal_min = raw.get("salary_min")
        sal_max = raw.get("salary_max")
        salary_str = f"USD {sal_min}-{sal_max}" if sal_min and sal_max else "Not disclosed by employer"
        results.append(
            _build_job_item(
                external_id=f"remoteok:{raw.get('id')}",
                company_name=company,
                title=title,
                description=desc,
                raw_location=loc or "Remote (Worldwide)",
                official_url=url,
                source_platform="RemoteOK Public API",
                workplace_type="remote",
                is_remote_hint=True,
                salary_or_stipend=salary_str,
                posted_at=_parse_iso_datetime(raw.get("date")),
                extra_skill_tags=raw.get("tags") or [],
            )
        )
    return results


def _fetch_adzuna_india() -> List[Dict[str, Any]]:
    if not settings.ADZUNA_APP_ID or not settings.ADZUNA_APP_KEY:
        return []
    results: List[Dict[str, Any]] = []
    queries = ["software engineer", "ai ml engineer", "full stack developer", "data scientist", "internship software"]
    for q in queries:
        data = _fetch_json(
            "https://api.adzuna.com/v1/api/jobs/in/search/1",
            params={
                "app_id": settings.ADZUNA_APP_ID,
                "app_key": settings.ADZUNA_APP_KEY,
                "results_per_page": 25,
                "what": q,
            },
        )
        for raw in data.get("results") or []:
            title = (raw.get("title") or "").strip()
            company = ((raw.get("company") or {}).get("display_name") or "").strip()
            url = (raw.get("redirect_url") or "").strip()
            loc = ((raw.get("location") or {}).get("display_name") or "India").strip()
            if not title or not company or not url:
                continue
            sal_min = raw.get("salary_min")
            sal_max = raw.get("salary_max")
            salary_str = f"INR {int(sal_min):,}-{int(sal_max):,}" if sal_min and sal_max else "Not disclosed by employer"
            results.append(
                _build_job_item(
                    external_id=f"adzuna:in:{raw.get('id')}",
                    company_name=company,
                    title=title,
                    description=_clean_html(raw.get("description") or ""),
                    raw_location=loc,
                    official_url=url,
                    source_platform="Adzuna India API",
                    raw_type=raw.get("contract_time") or raw.get("contract_type") or "",
                    salary_or_stipend=salary_str,
                    posted_at=_parse_iso_datetime(raw.get("created")),
                )
            )
    return results


def _fetch_jsearch_india() -> List[Dict[str, Any]]:
    if not settings.JSEARCH_RAPIDAPI_KEY:
        return []
    results: List[Dict[str, Any]] = []
    headers = {
        "X-RapidAPI-Key": settings.JSEARCH_RAPIDAPI_KEY,
        "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
    }
    for query in ["software engineer India", "AI ML internship India", "full stack developer India"]:
        data = _fetch_json(
            "https://jsearch.p.rapidapi.com/search",
            params={"query": query, "page": "1", "num_pages": "1", "country": "in"},
            headers=headers,
        )
        for raw in data.get("data") or []:
            title = (raw.get("job_title") or "").strip()
            company = (raw.get("employer_name") or "").strip()
            url = (raw.get("job_apply_link") or "").strip()
            city = raw.get("job_city") or ""
            state = raw.get("job_state") or ""
            loc = ", ".join(p for p in [city, state, "India"] if p)
            if not title or not company or not url:
                continue
            results.append(
                _build_job_item(
                    external_id=f"jsearch:{raw.get('job_id')}",
                    company_name=company,
                    title=title,
                    description=raw.get("job_description") or "",
                    raw_location=loc,
                    official_url=url,
                    source_platform=f"JSearch ({raw.get('job_publisher') or 'Authorized Feed'})",
                    raw_type=raw.get("job_employment_type") or "",
                    is_remote_hint=bool(raw.get("job_is_remote")),
                    posted_at=_parse_iso_datetime(raw.get("job_posted_at_datetime_utc")),
                )
            )
    return results


def _fetch_jooble_india() -> List[Dict[str, Any]]:
    if not settings.JOOBLE_API_KEY:
        return []
    results: List[Dict[str, Any]] = []
    with httpx.Client(timeout=12.0, headers=HTTP_HEADERS) as client:
        for kw in ["software engineer", "ai ml intern", "full stack developer", "data science intern"]:
            resp = client.post(
                f"https://jooble.org/api/{settings.JOOBLE_API_KEY}",
                json={"keywords": kw, "location": "India"},
            )
            resp.raise_for_status()
            for raw in resp.json().get("jobs") or []:
                title = (raw.get("title") or "").strip()
                company = (raw.get("company") or "Employer via Jooble").strip()
                url = (raw.get("link") or "").strip()
                loc = (raw.get("location") or "India").strip()
                if not title or not url:
                    continue
                results.append(
                    _build_job_item(
                        external_id=f"jooble:{raw.get('id')}",
                        company_name=company,
                        title=title,
                        description=_clean_html(raw.get("snippet") or ""),
                        raw_location=loc,
                        official_url=url,
                        source_platform="Jooble India API",
                        raw_type=raw.get("type") or "",
                        salary_or_stipend=raw.get("salary") or "Not disclosed by employer",
                        posted_at=_parse_iso_datetime(raw.get("updated")),
                    )
                )
    return results


def expire_outdated_jobs(db: Session, verify_batch_size: int = 35) -> int:
    """Mark past-deadline jobs expired and re-verify oldest active application URLs."""
    now = datetime.now(timezone.utc)
    expired_count = 0

    deadline_jobs = db.query(Job).filter(Job.deadline.isnot(None), Job.verification_status != "expired").all()
    for job in deadline_jobs:
        dl = job.deadline
        if dl and dl.tzinfo is None:
            dl = dl.replace(tzinfo=timezone.utc)
        if dl and dl < now:
            job.verification_status = "expired"
            job.is_active = False
            expired_count += 1

    if verify_batch_size > 0:
        stale_candidates = (
            db.query(Job)
            .filter(Job.is_active.is_(True), Job.verification_status != "flagged")
            .order_by(Job.last_verified_at.asc())
            .limit(verify_batch_size)
            .all()
        )
        if stale_candidates:
            with ThreadPoolExecutor(max_workers=8) as pool:
                future_map = {pool.submit(verify_application_url, j.official_url): j for j in stale_candidates}
                for fut in as_completed(future_map):
                    job = future_map[fut]
                    try:
                        status_str = fut.result()
                        job.last_verified_at = now
                        if status_str == "expired":
                            job.verification_status = "expired"
                            job.is_active = False
                            expired_count += 1
                        elif status_str == "verified":
                            job.verification_status = "verified"
                    except Exception:
                        pass

    if expired_count or verify_batch_size > 0:
        db.commit()
    return expired_count


def reclassify_and_dedup_existing_jobs(db: Session) -> Dict[str, int]:
    """Repair legacy misclassified jobs, backfill state/city/work_mode, and deactivate duplicates."""
    jobs = db.query(Job).order_by(Job.created_at.asc()).all()
    seen_urls: set[str] = set()
    reclassified = 0
    deduped = 0

    for job in jobs:
        clean_url = normalize_application_url(job.official_url)
        uhash = compute_url_hash(clean_url)
        if uhash in seen_urls:
            db.delete(job)
            deduped += 1
            continue
        seen_urls.add(uhash)

        loc_info = parse_india_location(job.location, is_remote_hint=job.is_remote)
        cls = classify_job(job.title, job.description)
        job.url_hash = uhash
        job.official_url = clean_url or job.official_url
        job.city = loc_info["city"]
        job.state = loc_info["state"]
        job.work_mode = loc_info["work_mode"]
        job.is_remote = loc_info["is_remote"]
        job.job_type = cls["job_type"]
        job.job_category = cls["job_category"]
        job.internship_category = cls["internship_category"]
        job.company_logo_url = job.company_logo_url or infer_company_logo_url(job.company_name, job.official_url)
        job.is_paid = detect_is_paid(job.salary_or_stipend, job.description, job.job_type)
        india_eligible = is_india_or_remote_eligible(job.location, job.work_mode)
        job.is_active = bool(job.is_approved and job.verification_status != "expired" and india_eligible)
        reclassified += 1

    db.commit()
    return {"reclassified": reclassified, "duplicates_removed": deduped}


def run_job_aggregation(db: Session, verify_links_batch: int = 20) -> List[AggregationLog]:
    """Fetch jobs from permitted public APIs & official company ATS boards, deduplicate, check fraud & expiry."""
    reclassify_and_dedup_existing_jobs(db)
    expired_count = expire_outdated_jobs(db, verify_batch_size=verify_links_batch)
    company_map = {c.name.strip().lower(): c.id for c in db.query(Company).all()}

    sources: List[Tuple[str, Callable[[], List[Dict[str, Any]]], bool]] = [
        ("Greenhouse Official Company Boards", _fetch_greenhouse_boards, True),
        ("Lever Official Company Boards", _fetch_lever_boards, True),
        ("Ashby Official Company Boards", _fetch_ashby_boards, True),
        ("SmartRecruiters India Company Boards", _fetch_smartrecruiters_boards, True),
        ("Jobicy India/APAC API", _fetch_jobicy, True),
        ("Remotive Public API", _fetch_remotive, True),
        ("Arbeitnow Job Board API", _fetch_arbeitnow, True),
        ("RemoteOK Public API", _fetch_remoteok, True),
        ("Adzuna India API", _fetch_adzuna_india, bool(settings.ADZUNA_APP_ID and settings.ADZUNA_APP_KEY)),
        ("JSearch RapidAPI (LinkedIn/Indeed)", _fetch_jsearch_india, bool(settings.JSEARCH_RAPIDAPI_KEY)),
        ("Jooble India API", _fetch_jooble_india, bool(settings.JOOBLE_API_KEY)),
    ]

    logs: List[AggregationLog] = []
    for source_name, fetcher, enabled in sources:
        started_at = datetime.now(timezone.utc)
        fetched = added = updated = flagged = 0
        if not enabled:
            log_row = AggregationLog(
                source_name=source_name,
                status="skipped",
                jobs_fetched=0,
                jobs_added=0,
                jobs_updated=0,
                jobs_expired=0,
                jobs_flagged=0,
                error_message="API credentials not configured in environment.",
                started_at=started_at,
                finished_at=datetime.now(timezone.utc),
            )
            db.add(log_row)
            db.commit()
            db.refresh(log_row)
            logs.append(log_row)
            continue

        status_str = "success"
        err_msg = None
        try:
            items = fetcher()
            fetched = len(items)
            for item in items:
                outcome = _upsert_external_job(db, item, company_map=company_map)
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
    """Fast concurrent bootstrap of verified live India-wide jobs & internships when starting with an empty DB."""
    import os

    if os.environ.get("SKIP_INITIAL_JOB_SEED") == "true":
        return
    if db.query(Job).count() > 0:
        reclassify_and_dedup_existing_jobs(db)
        return
    try:
        company_map = {c.name.strip().lower(): c.id for c in db.query(Company).all()}
        tasks: List[Callable[[], List[Dict[str, Any]]]] = [
            lambda: _fetch_single_lever("Paytm", "paytm"),
            lambda: _fetch_single_lever("Meesho", "meesho"),
            lambda: _fetch_single_lever("Hevo Data", "hevodata"),
            lambda: _fetch_single_lever("FamPay", "fampay"),
            lambda: _fetch_single_lever("Dozee", "dozee"),
            lambda: _fetch_single_lever("Zeta", "zeta"),
            lambda: _fetch_single_greenhouse("Groww", "groww"),
            lambda: _fetch_single_greenhouse("TrueFoundry", "truefoundry"),
            lambda: _fetch_single_greenhouse("Razorpay", "razorpaysoftwareprivatelimited"),
            lambda: _fetch_single_greenhouse("Rubrik", "rubrik"),
            lambda: _fetch_single_greenhouse("Stripe", "stripe"),
            lambda: _fetch_single_greenhouse("Zscaler", "zscaler"),
            lambda: _fetch_single_ashby("Sarvam AI", "sarvam"),
            lambda: _fetch_single_ashby("Tekion", "tekion"),
            lambda: _fetch_single_smartrecruiters("Swiggy", "swiggy"),
            lambda: _fetch_single_smartrecruiters("Freshworks", "freshworks"),
            _fetch_jobicy,
        ]
        items: List[Dict[str, Any]] = []
        with ThreadPoolExecutor(max_workers=8) as pool:
            futures = [pool.submit(fn) for fn in tasks]
            for fut in as_completed(futures):
                try:
                    items.extend(fut.result())
                except Exception as exc:
                    logger.warning("Bootstrap source partial skip: %s", exc)

        for item in items:
            _upsert_external_job(db, item, company_map=company_map)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.warning("Initial fast job bootstrap skipped: %s", exc)
