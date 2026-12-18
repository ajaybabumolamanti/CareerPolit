import hashlib
import re
from typing import Any, Dict, Optional, Tuple
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

# Canonical Indian City -> State/UT mapping across India
INDIA_CITY_TO_STATE: Dict[str, Tuple[str, str]] = {
    "bengaluru": ("Bengaluru", "Karnataka"),
    "bangalore": ("Bengaluru", "Karnataka"),
    "mysuru": ("Mysuru", "Karnataka"),
    "mysore": ("Mysuru", "Karnataka"),
    "mangaluru": ("Mangaluru", "Karnataka"),
    "mangalore": ("Mangaluru", "Karnataka"),
    "hubballi": ("Hubballi", "Karnataka"),
    "hubli": ("Hubballi", "Karnataka"),
    "hyderabad": ("Hyderabad", "Telangana"),
    "warangal": ("Warangal", "Telangana"),
    "mumbai": ("Mumbai", "Maharashtra"),
    "navi mumbai": ("Navi Mumbai", "Maharashtra"),
    "thane": ("Thane", "Maharashtra"),
    "pune": ("Pune", "Maharashtra"),
    "nagpur": ("Nagpur", "Maharashtra"),
    "nashik": ("Nashik", "Maharashtra"),
    "aurangabad": ("Aurangabad", "Maharashtra"),
    "chennai": ("Chennai", "Tamil Nadu"),
    "coimbatore": ("Coimbatore", "Tamil Nadu"),
    "madurai": ("Madurai", "Tamil Nadu"),
    "tiruchirappalli": ("Tiruchirappalli", "Tamil Nadu"),
    "trichy": ("Tiruchirappalli", "Tamil Nadu"),
    "salem": ("Salem", "Tamil Nadu"),
    "new delhi": ("New Delhi", "Delhi"),
    "delhi": ("Delhi", "Delhi"),
    "delhi ncr": ("Delhi NCR", "Delhi"),
    "gurugram": ("Gurugram", "Haryana"),
    "gurgaon": ("Gurugram", "Haryana"),
    "faridabad": ("Faridabad", "Haryana"),
    "panchkula": ("Panchkula", "Haryana"),
    "noida": ("Noida", "Uttar Pradesh"),
    "greater noida": ("Greater Noida", "Uttar Pradesh"),
    "ghaziabad": ("Ghaziabad", "Uttar Pradesh"),
    "lucknow": ("Lucknow", "Uttar Pradesh"),
    "kanpur": ("Kanpur", "Uttar Pradesh"),
    "varanasi": ("Varanasi", "Uttar Pradesh"),
    "prayagraj": ("Prayagraj", "Uttar Pradesh"),
    "agra": ("Agra", "Uttar Pradesh"),
    "kolkata": ("Kolkata", "West Bengal"),
    "siliguri": ("Siliguri", "West Bengal"),
    "durgapur": ("Durgapur", "West Bengal"),
    "ahmedabad": ("Ahmedabad", "Gujarat"),
    "gandhinagar": ("Gandhinagar", "Gujarat"),
    "surat": ("Surat", "Gujarat"),
    "vadodara": ("Vadodara", "Gujarat"),
    "rajkot": ("Rajkot", "Gujarat"),
    "jaipur": ("Jaipur", "Rajasthan"),
    "udaipur": ("Udaipur", "Rajasthan"),
    "jodhpur": ("Jodhpur", "Rajasthan"),
    "kota": ("Kota", "Rajasthan"),
    "kochi": ("Kochi", "Kerala"),
    "cochin": ("Kochi", "Kerala"),
    "ernakulam": ("Kochi", "Kerala"),
    "thiruvananthapuram": ("Thiruvananthapuram", "Kerala"),
    "trivandrum": ("Thiruvananthapuram", "Kerala"),
    "kozhikode": ("Kozhikode", "Kerala"),
    "chandigarh": ("Chandigarh", "Chandigarh"),
    "mohali": ("Mohali", "Punjab"),
    "ludhiana": ("Ludhiana", "Punjab"),
    "amritsar": ("Amritsar", "Punjab"),
    "indore": ("Indore", "Madhya Pradesh"),
    "bhopal": ("Bhopal", "Madhya Pradesh"),
    "gwalior": ("Gwalior", "Madhya Pradesh"),
    "jabalpur": ("Jabalpur", "Madhya Pradesh"),
    "bhubaneswar": ("Bhubaneswar", "Odisha"),
    "cuttack": ("Cuttack", "Odisha"),
    "visakhapatnam": ("Visakhapatnam", "Andhra Pradesh"),
    "vizag": ("Visakhapatnam", "Andhra Pradesh"),
    "vijayawada": ("Vijayawada", "Andhra Pradesh"),
    "tirupati": ("Tirupati", "Andhra Pradesh"),
    "patna": ("Patna", "Bihar"),
    "guwahati": ("Guwahati", "Assam"),
    "panaji": ("Panaji", "Goa"),
    "dehradun": ("Dehradun", "Uttarakhand"),
    "haridwar": ("Haridwar", "Uttarakhand"),
    "ranchi": ("Ranchi", "Jharkhand"),
    "jamshedpur": ("Jamshedpur", "Jharkhand"),
    "raipur": ("Raipur", "Chhattisgarh"),
    "shimla": ("Shimla", "Himachal Pradesh"),
    "jammu": ("Jammu", "Jammu & Kashmir"),
    "srinagar": ("Srinagar", "Jammu & Kashmir"),
    "puducherry": ("Puducherry", "Puducherry"),
    "pondicherry": ("Puducherry", "Puducherry"),
    "imphal": ("Imphal", "Manipur"),
    "shillong": ("Shillong", "Meghalaya"),
    "aizawl": ("Aizawl", "Mizoram"),
    "kohima": ("Kohima", "Nagaland"),
    "agartala": ("Agartala", "Tripura"),
    "gangtok": ("Gangtok", "Sikkim"),
    "itanagar": ("Itanagar", "Arunachal Pradesh"),
}

INDIA_STATES = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
    "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
    "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
    "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
    "Delhi", "Chandigarh", "Puducherry", "Jammu & Kashmir", "Ladakh",
]

INDIA_INDICATOR_TERMS = set(INDIA_CITY_TO_STATE.keys()) | {s.lower() for s in INDIA_STATES} | {
    "india", "remote - india", "remote india", "india remote", "pan india", "all india",
    "ncr", "bengaluru-vtp", "bangalore-dd",
}

COMPANY_DOMAINS: Dict[str, str] = {
    "paytm": "paytm.com",
    "meesho": "meesho.com",
    "cred": "cred.club",
    "groww": "groww.in",
    "razorpay": "razorpay.com",
    "swiggy": "swiggy.in",
    "freshworks": "freshworks.com",
    "stripe": "stripe.com",
    "databricks": "databricks.com",
    "rubrik": "rubrik.com",
    "mongodb": "mongodb.com",
    "okta": "okta.com",
    "zscaler": "zscaler.com",
    "coinbase": "coinbase.com",
    "gitlab": "gitlab.com",
    "elastic": "elastic.co",
    "twilio": "twilio.com",
    "figma": "figma.com",
    "anthropic": "anthropic.com",
    "openai": "openai.com",
    "sarvam ai": "sarvam.ai",
    "tekion": "tekion.com",
    "signoz": "signoz.io",
    "supabase": "supabase.com",
    "composio": "composio.dev",
    "truefoundry": "truefoundry.com",
    "inmobi": "inmobi.com",
    "hevo data": "hevodata.com",
    "fampay": "fampay.in",
    "zeta": "zeta.tech",
    "dozee": "dozee.health",
    "mindtickle": "mindtickle.com",
    "pocket fm": "pocketfm.com",
    "hackerrank": "hackerrank.com",
    "bosch india": "bosch.in",
    "bosch": "bosch.com",
    "ixigo": "ixigo.com",
    "shipsy": "shipsy.io",
    "unacademy": "unacademy.com",
    "upstox": "upstox.com",
    "cars24": "cars24.com",
    "nobroker": "nobroker.in",
    "airtel": "airtel.in",
    "snowflake": "snowflake.com",
    "airbnb": "airbnb.com",
    "datadog": "datadoghq.com",
    "druva": "druva.com",
    "fivetran": "fivetran.com",
    "netskope": "netskope.com",
    "commvault": "commvault.com",
    "observe.ai": "observe.ai",
    "anyscale": "anyscale.com",
    "together ai": "together.ai",
    "clickhouse": "clickhouse.com",
    "modal": "modal.com",
    "elevenlabs": "elevenlabs.io",
    "cohere": "cohere.com",
    "notion": "notion.so",
    "zapier": "zapier.com",
    "headout": "headout.com",
    "mixpanel": "mixpanel.com",
    "launchdarkly": "launchdarkly.com",
    "scale ai": "scale.com",
    "western digital": "westerndigital.com",
}

TRACKING_QUERY_PARAMS = {
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "gh_src", "ref", "source", "src", "trk", "lever-source", "lever-origin", "oga",
}


def normalize_application_url(url: str) -> str:
    raw = (url or "").strip()
    if not raw:
        return ""
    try:
        parsed = urlparse(raw)
        filtered_qs = [
            (k, v) for k, v in parse_qsl(parsed.query, keep_blank_values=False)
            if k.lower() not in TRACKING_QUERY_PARAMS
        ]
        clean_path = parsed.path.rstrip("/") or "/"
        return urlunparse((
            parsed.scheme.lower() or "https",
            parsed.netloc.lower(),
            clean_path,
            "",
            urlencode(filtered_qs),
            "",
        ))
    except Exception:
        return raw.lower().rstrip("/")


def compute_url_hash(official_url: str) -> str:
    normalized = normalize_application_url(official_url)
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def compute_dedup_hash(company_name: str, title: str, official_url: str = "") -> str:
    clean_company = re.sub(r"\s+", " ", (company_name or "").strip().lower())
    clean_title = re.sub(r"\s+", " ", (title or "").strip().lower())
    clean_url = normalize_application_url(official_url)
    canonical = f"{clean_company}|{clean_title}|{clean_url}"
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def infer_company_logo_url(company_name: str, official_url: str = "") -> Optional[str]:
    key = (company_name or "").strip().lower()
    domain = COMPANY_DOMAINS.get(key)
    if not domain and official_url:
        host = urlparse(official_url).netloc.lower()
        # Only derive favicon from direct employer domain, not generic ATS hosts
        ats_hosts = ("greenhouse.io", "lever.co", "ashbyhq.com", "smartrecruiters.com", "remotive.com", "arbeitnow.com", "jobicy.com", "remoteok.com")
        if host and not any(host.endswith(a) for a in ats_hosts):
            domain = host.removeprefix("www.").removeprefix("careers.").removeprefix("jobs.")
    if domain:
        return f"https://www.google.com/s2/favicons?domain={domain}&sz=128"
    return None


def parse_india_location(raw_location: str, is_remote_hint: bool = False, workplace_type: str = "") -> Dict[str, Any]:
    loc_clean = re.sub(r"\s+", " ", (raw_location or "").strip())
    loc_lower = loc_clean.lower()
    wp_lower = (workplace_type or "").lower()

    if "hybrid" in loc_lower or "hybrid" in wp_lower:
        work_mode = "hybrid"
    elif is_remote_hint or "remote" in loc_lower or "work from home" in loc_lower or "wfh" in loc_lower or "anywhere" in loc_lower or wp_lower == "remote":
        work_mode = "remote"
    else:
        work_mode = "onsite"

    city: Optional[str] = None
    state: Optional[str] = None

    # Sort city keys longest-first so "navi mumbai" matches before "mumbai", "greater noida" before "noida"
    for c_key in sorted(INDIA_CITY_TO_STATE.keys(), key=len, reverse=True):
        if re.search(rf"(?<![a-z]){re.escape(c_key)}(?![a-z])", loc_lower):
            city, state = INDIA_CITY_TO_STATE[c_key]
            break

    if not state:
        for st in INDIA_STATES:
            if re.search(rf"(?<![a-z]){re.escape(st.lower())}(?![a-z])", loc_lower):
                state = st
                break

    if not state and "india" in loc_lower:
        state = "Pan-India / Remote" if work_mode == "remote" else "India"
        if work_mode == "remote" and not city:
            city = "Remote (India)"

    if not state and work_mode == "remote" and any(t in loc_lower for t in ("worldwide", "global", "anywhere", "apac", "asia")):
        state = "Remote (India Eligible)"
        city = "Remote"

    if not loc_clean:
        loc_clean = "Remote (India)" if work_mode == "remote" else "India"

    return {
        "location": loc_clean[:200],
        "city": city,
        "state": state,
        "work_mode": work_mode,
        "is_remote": work_mode == "remote",
    }


def is_india_or_remote_eligible(location: str, workplace_type: str = "") -> bool:
    combined = f"{location} {workplace_type}".lower()
    if any(re.search(rf"(?<![a-z]){re.escape(term)}(?![a-z])", combined) for term in INDIA_INDICATOR_TERMS):
        return True
    # Only accept global remote feeds if explicitly Worldwide / Anywhere / APAC / Asia / India
    if any(w in combined for w in ("worldwide", "anywhere", "global", "apac", "asia")):
        return True
    return False


_INTERN_RE = re.compile(r"\b(intern|internship|interns|trainee|apprentice|co-op|coop)\b", re.IGNORECASE)
_EXPERIENCE_SENIOR_RE = re.compile(
    r"\b(senior|sr\.?|staff|principal|lead|manager|director|head|vp|architect|3\+\s*years|4\+\s*years|5\+\s*years|6\+\s*years|7\+\s*years|8\+\s*years)\b",
    re.IGNORECASE,
)
_EXPERIENCE_ENTRY_RE = re.compile(
    r"\b(intern|internship|fresher|junior|jr\.?|entry[\s-]level|graduate|new grad|trainee|0-1|0-2|associate)\b",
    re.IGNORECASE,
)


def classify_job(title: str, description: str, raw_type: str = "") -> Dict[str, Any]:
    title_clean = (title or "").strip()
    raw_type_clean = (raw_type or "").strip()
    title_and_type = f"{title_clean} {raw_type_clean}".lower()
    full_text = f"{title_clean} {raw_type_clean} {description[:1200]}".lower()

    # Strict word-boundary check ONLY on title & raw employment type (prevents 'internal'/'international' false positives)
    is_intern = bool(_INTERN_RE.search(title_and_type))
    if is_intern:
        job_type = "internship"
    elif re.search(r"\b(part[\s-]?time)\b", title_and_type):
        job_type = "part_time"
    elif re.search(r"\b(contract|contractor|freelance)\b", title_and_type):
        job_type = "contract"
    else:
        job_type = "full_time"

    # Experience level
    if job_type == "internship":
        exp_level = "Fresher / Entry Level"
    elif _EXPERIENCE_SENIOR_RE.search(title_clean):
        exp_level = "Experienced"
    elif _EXPERIENCE_ENTRY_RE.search(title_clean):
        exp_level = "Fresher / Entry Level"
    elif _EXPERIENCE_SENIOR_RE.search(full_text[:600]):
        exp_level = "Experienced"
    else:
        exp_level = "Mid / Entry Level"

    # Detailed domain categorization covering Phase 2 & Phase 3 domains
    job_category = _classify_domain_category(title_clean, full_text)
    internship_category = _classify_internship_category(title_clean, full_text) if job_type == "internship" else None

    return {
        "job_type": job_type,
        "experience_level": exp_level,
        "job_category": job_category,
        "internship_category": internship_category,
    }


def _classify_domain_category(title: str, text: str) -> str:
    tl = title.lower()
    if any(k in tl for k in ("generative ai", "genai", "llm", "rag", "agentic", "ai agent", "prompt")):
        return "Generative AI"
    if any(k in tl for k in ("ai engineer", "applied ai", "ai researcher", "artificial intelligence")):
        return "AI Engineering"
    if any(k in tl for k in ("machine learning", "ml engineer", "deep learning", "mlops", "computer vision", "nlp")):
        return "Machine Learning"
    if any(k in tl for k in ("data scientist", "data science")):
        return "Data Science"
    if any(k in tl for k in ("data analyst", "analytics", "business intelligence", "bi analyst")):
        return "Data Analytics"
    if any(k in tl for k in ("full stack", "fullstack", "full-stack")):
        return "Full Stack Development"
    if any(k in tl for k in ("frontend", "front-end", "front end", "react", "angular", "ui engineer")):
        return "Frontend Development"
    if any(k in tl for k in ("backend", "back-end", "back end", "api engineer")):
        return "Backend Development"
    if any(k in tl for k in ("cybersecurity", "security engineer", "appsec", "infosec", "soc ", "red team", "penetration")):
        return "Cybersecurity"
    if any(k in tl for k in ("devops", "sre", "site reliability", "platform engineer", "kubernetes")):
        return "DevOps"
    if any(k in tl for k in ("cloud", "aws", "azure", "gcp")):
        return "Cloud Computing"
    if "python" in tl:
        return "Python Development"
    if "java" in tl and "javascript" not in tl:
        return "Java Development"
    if any(k in tl for k in ("software", "sde", "developer", "engineer", "programmer", "qa", "test", "mobile", "android", "ios")):
        return "Software Engineering"
    # Fallback to text signals
    if any(k in text for k in ("generative ai", "llm", "retrieval augmented")):
        return "Generative AI"
    if any(k in text for k in ("machine learning", "pytorch", "tensorflow")):
        return "Machine Learning"
    if "data science" in text:
        return "Data Science"
    if "software" in text or "engineering" in text:
        return "Software Engineering"
    return "Tech & Operations"


def _has_keyword(text: str, keywords: Tuple[str, ...]) -> bool:
    for kw in keywords:
        if re.search(rf"\b{re.escape(kw)}\b", text, re.IGNORECASE):
            return True
    return False


def _classify_internship_category(title: str, text: str) -> str:
    combined = f"{title} {text[:700]}".lower()
    if _has_keyword(combined, ("rag", "retrieval-augmented", "retrieval augmented")):
        return "RAG Development"
    if _has_keyword(combined, ("ai agent", "ai agents", "agentic", "agentic ai", "langgraph", "crewai", "autogen")):
        return "AI Agent Development"
    if _has_keyword(combined, ("llm", "llms", "large language model", "large language models")):
        return "LLM Engineering"
    if _has_keyword(combined, ("generative ai", "genai", "gen ai")):
        return "Generative AI"
    if _has_keyword(combined, ("ai/ml", "machine learning", "deep learning", "artificial intelligence", "nlp", "computer vision", "ai intern", "ml intern")):
        return "AI/ML"
    if _has_keyword(combined, ("data science", "data scientist", "data analytics", "data analyst", "analytics engineer", "pandas")):
        return "Data Science"
    if _has_keyword(combined, ("python",)) and not _has_keyword(combined, ("full stack", "fullstack", "full-stack", "react", "frontend")):
        return "Python Development"
    if _has_keyword(combined, ("full stack", "fullstack", "full-stack", "frontend", "front-end", "react", "next.js", "web developer", "web development")):
        return "Full Stack Development"
    if _has_keyword(combined, ("software", "sde", "backend", "developer", "engineering", "engineer", "security", "cloud", "devops", "qa", "java")):
        return "Software Development"
    return "General / Non-Tech"


def detect_is_paid(salary_or_stipend: str, description: str, job_type: str) -> Optional[bool]:
    sal = (salary_or_stipend or "").lower()
    desc = (description or "").lower()
    if "unpaid" in sal or "unpaid internship" in desc or "no stipend" in desc:
        return False
    if any(sym in sal for sym in ("₹", "inr", "lpa", "$", "eur", "£", "/month", "/yr", "stipend", "k")):
        if "not disclosed" not in sal:
            return True
    if re.search(r"(paid internship|stipend\s+of|monthly stipend|competitive stipend|competitive salary)", desc):
        return True
    if job_type != "internship":
        return True
    return None
