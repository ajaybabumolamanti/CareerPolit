import sqlite3
import time
from typing import Any, Dict, List, Optional

import httpx
from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.coding import CodingChallenge, CodingSubmission
from app.models.user import StudentProfile, User
from app.services.notification_service import log_activity

settings = get_settings()

# Mapping to Piston isolated container runtimes (never executed on main app server)
PISTON_LANGUAGE_MAP: Dict[str, Dict[str, str]] = {
    "c": {"language": "c", "version": "10.2.0", "filename": "main.c"},
    "cpp": {"language": "c++", "version": "10.2.0", "filename": "main.cpp"},
    "java": {"language": "java", "version": "15.0.2", "filename": "Main.java"},
    "python": {"language": "python", "version": "3.10.0", "filename": "main.py"},
    "javascript": {"language": "javascript", "version": "18.15.0", "filename": "main.js"},
    "typescript": {"language": "typescript", "version": "5.0.3", "filename": "main.ts"},
    "go": {"language": "go", "version": "1.16.2", "filename": "main.go"},
    "rust": {"language": "rust", "version": "1.68.2", "filename": "main.rs"},
    "php": {"language": "php", "version": "8.2.3", "filename": "main.php"},
}


def _run_sql_in_memory_sandbox(sql_schema: str, query: str) -> Dict[str, Any]:
    """Isolated, ephemeral in-memory SQLite sandbox strictly for SQL SELECT challenges."""
    cleaned = query.strip().rstrip(";")
    upper = cleaned.upper()
    forbidden = ("ATTACH", "DETACH", "PRAGMA", "VACUUM", "DROP ", "ALTER ", "CREATE ", "INSERT ", "UPDATE ", "DELETE ")
    if not upper.startswith("SELECT") and not upper.startswith("WITH"):
        return {"stdout": "", "stderr": "Only SELECT / WITH queries are permitted in the SQL arena.", "runtime_ms": 0}
    if any(tok in upper for tok in forbidden):
        return {"stdout": "", "stderr": "Disallowed SQL statement in read-only challenge sandbox.", "runtime_ms": 0}

    start = time.perf_counter()
    conn = sqlite3.connect(":memory:")
    try:
        if sql_schema:
            conn.executescript(sql_schema)
        cursor = conn.execute(cleaned)
        rows = cursor.fetchmany(100)
        lines = ["|".join(str(col) for col in row) for row in rows]
        elapsed = int((time.perf_counter() - start) * 1000)
        return {"stdout": "\n".join(lines), "stderr": "", "runtime_ms": elapsed}
    except Exception as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        return {"stdout": "", "stderr": str(exc), "runtime_ms": elapsed}
    finally:
        conn.close()


def execute_in_sandbox(
    language: str,
    source_code: str,
    stdin: str = "",
    sql_schema: Optional[str] = None,
) -> Dict[str, Any]:
    lang = language.lower().strip()
    if lang == "sql":
        return _run_sql_in_memory_sandbox(sql_schema or "", source_code)

    runtime = PISTON_LANGUAGE_MAP.get(lang)
    if not runtime:
        raise HTTPException(status_code=400, detail=f"Unsupported language '{language}'.")

    if not settings.CODE_EXECUTION_API_URL:
        return {
            "stdout": "",
            "stderr": "Isolated code execution sandbox URL (CODE_EXECUTION_API_URL) is not configured.",
            "runtime_ms": 0,
            "sandbox_unavailable": True,
        }

    payload = {
        "language": runtime["language"],
        "version": runtime["version"],
        "files": [{"name": runtime["filename"], "content": source_code}],
        "stdin": stdin,
        "run_timeout": settings.CODE_EXECUTION_TIMEOUT_SECONDS * 1000,
    }
    start = time.perf_counter()
    try:
        with httpx.Client(timeout=float(settings.CODE_EXECUTION_TIMEOUT_SECONDS + 5)) as client:
            resp = client.post(f"{settings.CODE_EXECUTION_API_URL.rstrip('/')}/execute", json=payload)
            if resp.status_code >= 400:
                return {
                    "stdout": "",
                    "stderr": f"Sandbox service returned HTTP {resp.status_code}: {resp.text[:300]}",
                    "runtime_ms": int((time.perf_counter() - start) * 1000),
                    "sandbox_unavailable": True,
                }
            data = resp.json()
    except Exception as exc:
        return {
            "stdout": "",
            "stderr": f"Isolated sandbox unreachable ({exc}). Configure a local Piston/Judge0 container or check network.",
            "runtime_ms": int((time.perf_counter() - start) * 1000),
            "sandbox_unavailable": True,
        }

    compile_out = data.get("compile") or {}
    if compile_out.get("code", 0) != 0:
        return {
            "stdout": compile_out.get("stdout", ""),
            "stderr": compile_out.get("stderr") or compile_out.get("output", "Compilation error"),
            "runtime_ms": int((time.perf_counter() - start) * 1000),
            "sandbox_unavailable": False,
        }

    run_out = data.get("run") or {}
    return {
        "stdout": (run_out.get("stdout") or "").strip(),
        "stderr": (run_out.get("stderr") or "").strip(),
        "runtime_ms": int((time.perf_counter() - start) * 1000),
        "sandbox_unavailable": False,
    }


def submit_solution(
    db: Session,
    user: User,
    challenge: CodingChallenge,
    language: str,
    source_code: str,
    is_timed: bool = False,
) -> CodingSubmission:
    tests = (challenge.sample_tests or []) + (challenge.hidden_tests or [])
    passed = 0
    total = len(tests)
    total_runtime = 0
    last_stdout = ""
    last_stderr = ""
    sandbox_down = False

    for test in tests:
        res = execute_in_sandbox(
            language=language,
            source_code=source_code,
            stdin=str(test.get("input", "")),
            sql_schema=challenge.sql_schema,
        )
        total_runtime += res.get("runtime_ms", 0)
        last_stdout = res.get("stdout", "")
        last_stderr = res.get("stderr", "")
        if res.get("sandbox_unavailable"):
            sandbox_down = True
            break
        expected = str(test.get("expected_output", "")).strip()
        if last_stdout.strip() == expected and not last_stderr:
            passed += 1

    if sandbox_down:
        status_str = "sandbox_unavailable"
    elif last_stderr and passed == 0:
        status_str = "runtime_error"
    elif passed == total and total > 0:
        status_str = "accepted"
    else:
        status_str = "wrong_answer"

    sub = CodingSubmission(
        user_id=user.id,
        challenge_id=challenge.id,
        language=language.lower(),
        source_code=source_code,
        status=status_str,
        passed_count=passed,
        total_count=total,
        runtime_ms=total_runtime,
        stdout=last_stdout,
        stderr=last_stderr,
        is_timed=is_timed,
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)
    log_activity(db, user.id, "coding_submitted", f"{challenge.title} ({language}) -> {status_str} ({passed}/{total})")
    return sub


def get_coding_leaderboard(db: Session, limit: int = 20) -> List[Dict[str, Any]]:
    rows = (
        db.query(
            CodingSubmission.user_id,
            func.count(func.distinct(CodingSubmission.challenge_id)).label("solved_count"),
            func.count(CodingSubmission.id).label("total_submissions"),
        )
        .filter(CodingSubmission.status == "accepted")
        .group_by(CodingSubmission.user_id)
        .order_by(func.count(func.distinct(CodingSubmission.challenge_id)).desc())
        .limit(limit)
        .all()
    )
    leaderboard = []
    for rank, row in enumerate(rows, start=1):
        profile = db.query(StudentProfile).filter(StudentProfile.user_id == row.user_id).first()
        leaderboard.append(
            {
                "rank": rank,
                "user_id": row.user_id,
                "full_name": profile.full_name if profile else "Student",
                "college_name": profile.college_name if profile else "",
                "solved_count": row.solved_count,
                "accepted_submissions": row.total_submissions,
            }
        )
    return leaderboard

