from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.core.firebase_admin import AuthenticatedUser, verify_firebase_token
from app.models.schemas import PronunciationResponse, TranscriptionResponse
from app.services.pronunciation_analysis.assessor import assess_pronunciation
from app.services.speech_to_text.transcriber import (
    read_upload_with_limit,
    resolve_audio_mime_type,
    transcribe_audio,
)

router = APIRouter(prefix="/api/v1/speech", tags=["speech"])


@router.post("/transcribe", response_model=TranscriptionResponse)
async def transcribe_endpoint(
    audio: UploadFile = File(...),
    duration_seconds: float | None = Form(default=None),
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> TranscriptionResponse:
    """Transcribe uploaded audio into text."""
    audio_bytes = await read_upload_with_limit(audio)
    mime_type = resolve_audio_mime_type(audio.content_type, audio.filename)
    return await transcribe_audio(
        audio_bytes=audio_bytes,
        filename=audio.filename or "recording.webm",
        content_type=mime_type,
        duration_seconds=duration_seconds,
    )


@router.post("/pronunciation", response_model=PronunciationResponse)
async def pronunciation_endpoint(
    expected_text: str = Form(..., min_length=1, max_length=1000),
    audio: UploadFile = File(...),
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> PronunciationResponse:
    """Assess user pronunciation against expected text."""
    audio_bytes = await read_upload_with_limit(audio)
    mime_type = resolve_audio_mime_type(audio.content_type, audio.filename)
    return await assess_pronunciation(
        audio_bytes=audio_bytes,
        expected_text=expected_text,
        filename=audio.filename or "pronunciation.wav",
        content_type=mime_type,
    )
