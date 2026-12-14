import asyncio
import json
import re
from typing import Any
from weakref import WeakKeyDictionary

import httpx

from app.core.config import settings

_HTTP_CLIENTS: WeakKeyDictionary[asyncio.AbstractEventLoop, httpx.AsyncClient] = WeakKeyDictionary()


def _get_http_client() -> httpx.AsyncClient:
    """Return a reusable AsyncClient scoped to the active event loop."""
    loop = asyncio.get_running_loop()
    client = _HTTP_CLIENTS.get(loop)
    if client is None or client.is_closed:
        client = httpx.AsyncClient(
            timeout=45.0,
            limits=httpx.Limits(max_keepalive_connections=20, max_connections=50),
        )
        _HTTP_CLIENTS[loop] = client
    return client

AI_SETUP_MESSAGE = (
    "No AI language model API key is configured. Set GEMINI_API_KEY or OPENAI_API_KEY "
    "in backend/.env to enable AI-powered grammar, communication, and interview evaluation."
)


def get_active_llm_provider() -> str | None:
    """Return active LLM provider name in priority order."""
    if settings.is_gemini_configured:
        return "gemini"
    if settings.is_openai_configured:
        return "openai"
    return None


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    """Parse JSON from model response, stripping optional markdown fences."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    return json.loads(cleaned)


async def generate_structured_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
) -> tuple[str | None, dict[str, Any] | None, str | None]:
    """Call configured LLM (Gemini or OpenAI) and return (provider, parsed_json, error_message)."""
    provider = get_active_llm_provider()
    if provider is None:
        return None, None, AI_SETUP_MESSAGE

    for attempt in range(2):
        try:
            if provider == "gemini":
                data = await _call_gemini_json(system_prompt, user_prompt, temperature)
                return "gemini", data, None
            data = await _call_openai_json(system_prompt, user_prompt, temperature)
            return "openai", data, None
        except httpx.HTTPStatusError as exc:
            status_code = exc.response.status_code
            if status_code in (429, 503) and attempt == 0:
                await asyncio.sleep(1.0)
                continue
            return provider, None, f"AI provider '{provider}' returned HTTP {status_code}."
        except Exception as exc:
            return provider, None, f"AI provider '{provider}' request failed: {exc.__class__.__name__}"

    return provider, None, f"AI provider '{provider}' request failed after retry."


async def _call_gemini_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float,
) -> dict[str, Any]:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    generation_config: dict[str, Any] = {
        "temperature": temperature,
        "responseMimeType": "application/json",
    }
    if "gemini-3" in settings.gemini_model.lower():
        generation_config["thinkingConfig"] = {"thinkingLevel": "minimal"}

    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": generation_config,
    }
    client = _get_http_client()
    resp = await client.post(
        url,
        params={"key": settings.gemini_api_key},
        json=payload,
    )
    if resp.status_code == 400 and "thinkingConfig" in generation_config:
        # Fallback if a specific Gemini 3 variant rejects minimal thinkingConfig.
        generation_config.pop("thinkingConfig", None)
        resp = await client.post(
            url,
            params={"key": settings.gemini_api_key},
            json=payload,
        )
    resp.raise_for_status()
    body = resp.json()

    text = body["candidates"][0]["content"]["parts"][0]["text"]
    return _extract_json_object(text)


async def _call_openai_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float,
) -> dict[str, Any]:
    url = "https://api.openai.com/v1/chat/completions"
    payload = {
        "model": settings.openai_model,
        "temperature": temperature,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    headers = {"Authorization": f"Bearer {settings.openai_api_key}"}
    client = _get_http_client()
    resp = await client.post(url, headers=headers, json=payload)
    resp.raise_for_status()
    body = resp.json()

    text = body["choices"][0]["message"]["content"]
    return _extract_json_object(text)
