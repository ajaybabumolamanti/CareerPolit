import re
from typing import List, Tuple
from urllib.parse import urlparse

SUSPICIOUS_FEE_PATTERNS = [
    r"registration\s+fee",
    r"security\s+deposit",
    r"pay\s+(?:a\s+)?fee",
    r"processing\s+charge",
    r"training\s+fee\s+required",
    r"refundable\s+deposit",
]

SUSPICIOUS_CONTACT_PATTERNS = [
    r"whatsapp\s+only",
    r"telegram\s+me",
    r"dm\s+on\s+whatsapp",
    r"@gmail\.com",
    r"@yahoo\.com",
]

UNREALISTIC_SALARY_PATTERNS = [
    r"\$\s*[5-9]\d{2}\s*/\s*hr.*no\s+experience",
    r"earn\s+\$?10,?000\s*/\s*week\s+from\s+home",
    r"guaranteed\s+placement\s+without\s+interview",
]

FREE_SHORTENER_DOMAINS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "rb.gy",
    "is.gd",
}


def analyze_job_for_fraud(
    company_name: str,
    title: str,
    description: str,
    official_url: str,
    salary_or_stipend: str = "",
) -> Tuple[float, List[str]]:
    """
    Heuristic risk analyzer for job postings.
    Flags suspicious indicators for manual admin verification without
    auto-labeling any company as fraudulent without verified evidence.
    """
    flags: List[str] = []
    score = 0.0
    combined_text = f"{title} {description} {salary_or_stipend}".lower()

    for pat in SUSPICIOUS_FEE_PATTERNS:
        if re.search(pat, combined_text):
            flags.append("Mentions upfront registration/security/training fee — requires manual verification.")
            score += 0.45
            break

    for pat in UNREALISTIC_SALARY_PATTERNS:
        if re.search(pat, combined_text):
            flags.append("Contains unrealistic compensation or guaranteed-placement claim — requires verification.")
            score += 0.35
            break

    for pat in SUSPICIOUS_CONTACT_PATTERNS:
        if re.search(pat, combined_text):
            flags.append("Directs candidates to informal contact channels (personal webmail/messaging app).")
            score += 0.25
            break

    parsed = urlparse(official_url or "")
    domain = parsed.netloc.lower()
    if not parsed.scheme.startswith("http") or not domain:
        flags.append("Missing or malformed application URL.")
        score += 0.4
    elif any(domain == s or domain.endswith(f".{s}") for s in FREE_SHORTENER_DOMAINS):
        flags.append(f"Uses URL shortener ({domain}) instead of direct employer careers domain.")
        score += 0.30
    elif parsed.scheme != "https":
        flags.append("Application link does not use HTTPS.")
        score += 0.15

    if not company_name or len(company_name.strip()) < 2:
        flags.append("Missing verified employer name.")
        score += 0.3

    return min(round(score, 2), 1.0), flags

