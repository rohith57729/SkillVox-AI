import base64
from pathlib import Path
from typing import Any
from fastapi import HTTPException, UploadFile, status
import httpx

MAX_AUDIO_BYTES = 15 * 1024 * 1024  # 15 MB upload ceiling


async def read_upload_with_limit(
    upload: UploadFile,
    max_bytes: int = MAX_AUDIO_BYTES,
) -> bytes:
    """Read an uploaded audio file in chunks and reject payloads exceeding max_bytes."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail=f"Audio upload exceeds maximum allowed size ({max_bytes // (1024 * 1024)} MB).",
            )
        chunks.append(chunk)
    return b"".join(chunks)

from app.core.config import settings
from app.models.schemas import TranscriptionResponse
from app.services.ai_client import _get_http_client

STT_SETUP_MESSAGE = (
    "No Speech-to-Text provider is configured. Set OPENAI_API_KEY (Whisper) or "
    "GEMINI_API_KEY in backend/.env to transcribe audio recordings."
)

_EXT_TO_AUDIO_MIME = {
    ".m4a": "audio/mp4",
    ".mp4": "audio/mp4",
    ".aac": "audio/aac",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".mpeg": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".opus": "audio/ogg",
    ".flac": "audio/flac",
    ".webm": "audio/webm",
}


def resolve_audio_mime_type(
    content_type: str | None,
    filename: str | None = None,
) -> str:
    """Resolve generic/octet-stream upload content types to a valid audio MIME type."""
    cleaned = (content_type or "").split(";", 1)[0].strip().lower()
    if cleaned in {"", "application/octet-stream", "binary/octet-stream"}:
        ext = Path(filename or "").suffix.lower()
        return _EXT_TO_AUDIO_MIME.get(ext, "audio/mp4" if ext == "" else "audio/webm")
    if cleaned in {"audio/x-m4a", "audio/m4a"}:
        return "audio/mp4"
    return cleaned


async def transcribe_audio(
    audio_bytes: bytes,
    filename: str = "recording.webm",
    content_type: str = "audio/webm",
    duration_seconds: float | None = None,
) -> TranscriptionResponse:
    """Transcribe recorded audio using OpenAI Whisper or Gemini multimodal API."""
    if not audio_bytes:
        return TranscriptionResponse(
            configured=settings.is_stt_configured,
            setup_message="Uploaded audio file is empty.",
        )

    try:
        if settings.is_openai_configured:
            text = await _transcribe_with_openai(audio_bytes, filename, content_type)
            return TranscriptionResponse(
                configured=True,
                provider="openai-whisper",
                transcript=text,
                duration_seconds=duration_seconds,
            )

        if settings.is_gemini_configured:
            resolved_mime = resolve_audio_mime_type(content_type, filename)
            text = await _transcribe_with_gemini(audio_bytes, resolved_mime)
            return TranscriptionResponse(
                configured=True,
                provider="gemini-audio",
                transcript=text,
                duration_seconds=duration_seconds,
            )
    except httpx.HTTPStatusError as exc:
        return TranscriptionResponse(
            configured=True,
            setup_message=f"Speech-to-Text provider returned HTTP {exc.response.status_code}.",
        )
    except Exception as exc:
        return TranscriptionResponse(
            configured=True,
            setup_message=f"Speech-to-Text request failed: {exc.__class__.__name__}.",
        )

    return TranscriptionResponse(
        configured=False,
        provider=None,
        transcript=None,
        duration_seconds=duration_seconds,
        setup_message=STT_SETUP_MESSAGE,
    )


async def _transcribe_with_openai(
    audio_bytes: bytes,
    filename: str,
    content_type: str,
) -> str:
    url = "https://api.openai.com/v1/audio/transcriptions"
    headers = {"Authorization": f"Bearer {settings.openai_api_key}"}
    files = {"file": (filename, audio_bytes, content_type)}
    data = {"model": settings.openai_whisper_model}
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(url, headers=headers, files=files, data=data)
        resp.raise_for_status()
        return resp.json().get("text", "").strip()


async def _transcribe_with_gemini(audio_bytes: bytes, content_type: str) -> str:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    encoded_audio = base64.b64encode(audio_bytes).decode("ascii")
    generation_config: dict[str, Any] = {"temperature": 0.0}
    if "gemini-3" in settings.gemini_model.lower():
        generation_config["thinkingConfig"] = {"thinkingLevel": "minimal"}

    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            "Transcribe the spoken words in this audio verbatim. "
                            "Return only the plain transcript text with no commentary. "
                            "If the audio is silent or has no intelligible speech, return an empty string."
                        )
                    },
                    {
                        "inline_data": {
                            "mime_type": content_type or "audio/mp4",
                            "data": encoded_audio,
                        }
                    },
                ],
            }
        ],
        "generationConfig": generation_config,
    }
    client = _get_http_client()
    resp = await client.post(
        url,
        params={"key": settings.gemini_api_key},
        json=payload,
    )
    if resp.status_code == 400 and "thinkingConfig" in generation_config:
        generation_config.pop("thinkingConfig", None)
        resp = await client.post(
            url,
            params={"key": settings.gemini_api_key},
            json=payload,
        )
    resp.raise_for_status()
    body = resp.json()

    return body["candidates"][0]["content"]["parts"][0]["text"].strip()
