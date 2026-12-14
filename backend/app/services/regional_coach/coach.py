from app.core.firebase_admin import list_user_records, save_user_record
from app.models.advanced_schemas import (
    RegionalPracticeEvaluateResponse,
    RegionalTranslateResponse,
)
from app.services.ai_client import generate_structured_json
from app.services.communication_analysis.speaking_metrics import compute_speaking_metrics

TRANSLATE_SYSTEM_PROMPT = """You are a bilingual communication coach helping learners express ideas from regional languages in natural, professional English.
Return strictly valid JSON:
{
  "natural_english": "string",
  "structure_explanation": "string",
  "useful_expressions": ["string"],
  "pronunciation_guide": "string"
}
Preserve the exact original meaning and intent while using clear, polite, professional English."""

PRACTICE_EVAL_PROMPT = """You are evaluating a learner's spoken English attempt of a target translated sentence.
Return strictly valid JSON:
{
  "meaning_preserved_score": number (0-100),
  "clarity_score": number (0-100),
  "feedback": ["string"]
}"""


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def translate_regional_to_english(
    source_language: str,
    source_text: str,
    context: str,
) -> RegionalTranslateResponse:
    """Convert regional language text into natural professional English with coaching notes."""
    user_prompt = (
        f"Source Language: {source_language}\n"
        f"Context: {context}\n"
        f"Original Sentence:\n{source_text}"
    )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=TRANSLATE_SYSTEM_PROMPT,
        user_prompt=user_prompt,
    )

    if data is None:
        return RegionalTranslateResponse(
            ai_configured=provider is not None,
            provider=provider,
            source_language=source_language,
            source_text=source_text,
            setup_message=err_msg,
        )

    return RegionalTranslateResponse(
        ai_configured=True,
        provider=provider,
        source_language=source_language,
        source_text=source_text,
        natural_english=str(data.get("natural_english") or ""),
        structure_explanation=str(data.get("structure_explanation") or ""),
        useful_expressions=[str(e) for e in (data.get("useful_expressions") or [])],
        pronunciation_guide=str(data.get("pronunciation_guide") or ""),
    )


async def evaluate_regional_spoken_practice(
    uid: str,
    source_language: str,
    source_text: str,
    target_english: str,
    spoken_transcript: str,
    duration_seconds: float,
) -> RegionalPracticeEvaluateResponse:
    """Evaluate user's spoken English attempt against the translated sentence."""
    metrics = compute_speaking_metrics(spoken_transcript, duration_seconds)

    provider, data, err_msg = await generate_structured_json(
        system_prompt=PRACTICE_EVAL_PROMPT,
        user_prompt=(
            f"Target Natural English: {target_english}\n"
            f"Learner Spoken Transcript: {spoken_transcript}\n"
            f"Speaking Pace: {metrics.words_per_minute} WPM"
        ),
    )

    if data is None:
        return RegionalPracticeEvaluateResponse(
            ai_configured=provider is not None,
            provider=provider,
            target_english=target_english,
            spoken_transcript=spoken_transcript,
            speaking_metrics=metrics,
            setup_message=err_msg,
        )

    meaning_score = _clamp(data.get("meaning_preserved_score"))
    clarity_score = _clamp(data.get("clarity_score"))
    feedback = [str(f) for f in (data.get("feedback") or [])]

    session_id = save_user_record(
        "regional_coaching",
        uid,
        {
            "sourceLanguage": source_language,
            "sourceText": source_text,
            "targetEnglish": target_english,
            "spokenTranscript": spoken_transcript,
            "meaningPreservedScore": meaning_score,
            "clarityScore": clarity_score,
            "feedback": feedback,
        },
        id_field="sessionId",
    )

    return RegionalPracticeEvaluateResponse(
        ai_configured=True,
        provider=provider,
        target_english=target_english,
        spoken_transcript=spoken_transcript,
        speaking_metrics=metrics,
        meaning_preserved_score=meaning_score,
        clarity_score=clarity_score,
        feedback=feedback,
        session_id=session_id,
    )


def list_regional_history(uid: str) -> list[dict]:
    """Return recent regional coaching sessions for uid."""
    return list_user_records("regional_coaching", uid, limit=15)
