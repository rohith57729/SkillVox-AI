import base64
import json
import re
from difflib import SequenceMatcher

import httpx

from app.core.config import settings
from app.models.schemas import PronunciationResponse
from app.services.speech_to_text.transcriber import transcribe_audio

AZURE_SETUP_MESSAGE = (
    "Azure Speech Pronunciation Assessment is not configured. Set AZURE_SPEECH_KEY and "
    "AZURE_SPEECH_REGION in backend/.env for phoneme-level pronunciation scoring."
)


def _normalize_words(text: str) -> list[str]:
    return re.findall(r"\b[\w']+\b", text.lower())


def compute_word_match_ratio(expected_text: str, recognized_text: str) -> float:
    """Compare expected vs recognized words honestly as a text-level similarity percentage."""
    exp_words = _normalize_words(expected_text)
    rec_words = _normalize_words(recognized_text)
    if not exp_words or not rec_words:
        return 0.0
    ratio = SequenceMatcher(None, exp_words, rec_words).ratio()
    return round(ratio * 100.0, 2)


async def assess_pronunciation(
    audio_bytes: bytes,
    expected_text: str,
    filename: str = "pronunciation.wav",
    content_type: str = "audio/wav",
) -> PronunciationResponse:
    """Run Azure Pronunciation Assessment when configured; otherwise report honest fallback."""
    if not audio_bytes:
        return PronunciationResponse(
            pronunciation_service_configured=settings.is_azure_speech_configured,
            assessment_mode="unconfigured",
            expected_text=expected_text,
            setup_message="Uploaded audio file is empty.",
        )

    if settings.is_azure_speech_configured:
        return await _assess_with_azure(audio_bytes, expected_text, content_type)

    # Honest fallback: if STT is available, compare recognized words ONLY and clearly disclose limitation
    if settings.is_stt_configured:
        stt_result = await transcribe_audio(audio_bytes, filename=filename, content_type=content_type)
        recognized = stt_result.transcript or ""
        match_ratio = compute_word_match_ratio(expected_text, recognized)
        return PronunciationResponse(
            pronunciation_service_configured=False,
            assessment_mode="transcript_comparison_only",
            provider=stt_result.provider,
            expected_text=expected_text,
            recognized_text=recognized,
            word_match_ratio=match_ratio,
            feedback=[
                f"Speech-to-text matched {match_ratio}% of the expected wording.",
                "Phoneme-level pronunciation scoring requires Azure Speech configuration.",
            ],
            setup_message=AZURE_SETUP_MESSAGE,
        )

    return PronunciationResponse(
        pronunciation_service_configured=False,
        assessment_mode="unconfigured",
        expected_text=expected_text,
        setup_message=(
            f"{AZURE_SETUP_MESSAGE} Alternatively, set OPENAI_API_KEY or GEMINI_API_KEY "
            "for speech-to-text word comparison."
        ),
    )


async def _assess_with_azure(
    audio_bytes: bytes,
    expected_text: str,
    content_type: str,
) -> PronunciationResponse:
    assessment_config = {
        "ReferenceText": expected_text,
        "GradingSystem": "HundredMark",
        "Granularity": "Phoneme",
        "Dimension": "Comprehensive",
        "EnableProsodyAssessment": "True",
    }
    encoded_header = base64.b64encode(json.dumps(assessment_config).encode("utf-8")).decode("ascii")
    url = (
        f"https://{settings.azure_speech_region}.stt.speech.microsoft.com/"
        "speech/recognition/conversation/cognitiveservices/v1?language=en-US"
    )
    headers = {
        "Ocp-Apim-Subscription-Key": settings.azure_speech_key,
        "Content-Type": content_type or "audio/wav; codecs=audio/pcm; samplerate=16000",
        "Pronunciation-Assessment": encoded_header,
        "Accept": "application/json",
    }
    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(url, headers=headers, content=audio_bytes)
        resp.raise_for_status()
        body = resp.json()

    nbest = (body.get("NBest") or [{}])[0]
    recognized = nbest.get("Display") or body.get("DisplayText") or ""
    accuracy = nbest.get("AccuracyScore")
    fluency = nbest.get("FluencyScore")
    completeness = nbest.get("CompletenessScore")
    prosody = nbest.get("ProsodyScore")
    match_ratio = compute_word_match_ratio(expected_text, recognized)

    return PronunciationResponse(
        pronunciation_service_configured=True,
        assessment_mode="azure_phoneme_assessment",
        provider="azure-speech",
        expected_text=expected_text,
        recognized_text=recognized,
        accuracy_score=accuracy,
        fluency_score=fluency,
        completeness_score=completeness,
        prosody_score=prosody,
        word_match_ratio=match_ratio,
        feedback=[
            "Phoneme-level pronunciation assessment completed via Azure Speech Service."
        ],
    )
