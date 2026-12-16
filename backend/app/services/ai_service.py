import json
from typing import Any, Dict, Optional

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.core.config import get_settings
from app.core.logging import logger

settings = get_settings()


def is_llm_configured() -> bool:
    return bool(settings.LLM_API_KEY and settings.LLM_API_KEY.strip())


@retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=1, max=4), reraise=True)
def _post_chat_completion(payload: Dict[str, Any]) -> Dict[str, Any]:
    url = f"{settings.LLM_BASE_URL.rstrip('/')}/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.LLM_API_KEY}",
        "Content-Type": "application/json",
    }
    with httpx.Client(timeout=25.0) as client:
        resp = client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        return resp.json()


def call_llm_text(system_prompt: str, user_prompt: str, temperature: float = 0.3) -> Optional[str]:
    if not is_llm_configured():
        return None
    try:
        data = _post_chat_completion(
            {
                "model": settings.LLM_MODEL,
                "temperature": temperature,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            }
        )
        return data["choices"][0]["message"]["content"]
    except Exception as exc:
        logger.warning("LLM text call failed, falling back to deterministic engine: %s", exc)
        return None


def call_llm_json(system_prompt: str, user_prompt: str, temperature: float = 0.2) -> Optional[Dict[str, Any]]:
    if not is_llm_configured():
        return None
    try:
        data = _post_chat_completion(
            {
                "model": settings.LLM_MODEL,
                "temperature": temperature,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            }
        )
        raw = data["choices"][0]["message"]["content"]
        return json.loads(raw)
    except Exception as exc:
        logger.warning("LLM JSON call failed, falling back to deterministic engine: %s", exc)
        return None

