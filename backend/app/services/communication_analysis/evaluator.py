from app.models.schemas import (
    CommunicationAnalysisResponse,
    CommunicationScores,
    GrammarErrorItem,
)
from app.services.ai_client import generate_structured_json
from app.services.communication_analysis.speaking_metrics import compute_speaking_metrics

COMMUNICATION_SYSTEM_PROMPT = """You are an AI communication coach evaluating spoken responses from students and job seekers.
Given the question, the user's transcript, and measured speaking metrics (WPM, filler words), return strictly valid JSON:
{
  "scores": {
    "grammar": number (0-100),
    "vocabulary": number (0-100),
    "fluency": number (0-100),
    "clarity": number (0-100),
    "relevance": number (0-100)
  },
  "corrected_text": "string",
  "grammar_errors": [
    {"original": "string", "correction": "string", "explanation": "string"}
  ],
  "vocabulary_suggestions": ["string"],
  "strengths": ["string"],
  "recommendations": ["string"]
}
Base scores strictly on evidence in the transcript and metrics."""


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def evaluate_communication(
    question: str,
    transcript: str,
    duration_seconds: float,
) -> CommunicationAnalysisResponse:
    """Evaluate communication quality, combining measured speaking metrics with LLM feedback."""
    metrics = compute_speaking_metrics(transcript, duration_seconds)
    user_prompt = (
        f"Question: {question}\n"
        f"Duration (seconds): {metrics.duration_seconds}\n"
        f"Word count: {metrics.word_count}\n"
        f"Words per minute: {metrics.words_per_minute}\n"
        f"Filler words count: {metrics.filler_word_count} ({', '.join(metrics.filler_words_found) or 'none'})\n"
        f"Transcript:\n{transcript}"
    )

    provider, data, error_msg = await generate_structured_json(
        system_prompt=COMMUNICATION_SYSTEM_PROMPT,
        user_prompt=user_prompt,
    )

    if data is None:
        return CommunicationAnalysisResponse(
            ai_configured=provider is not None,
            provider=provider,
            speaking_metrics=metrics,
            scores=None,
            setup_message=error_msg,
        )

    raw_scores = data.get("scores") or {}
    grammar = _clamp(raw_scores.get("grammar"))
    vocabulary = _clamp(raw_scores.get("vocabulary"))
    fluency = _clamp(raw_scores.get("fluency"))
    clarity = _clamp(raw_scores.get("clarity"))
    relevance = _clamp(raw_scores.get("relevance"))
    overall = round((grammar + vocabulary + fluency + clarity + relevance) / 5.0, 2)

    errors = [
        GrammarErrorItem(
            original=str(item.get("original", "")),
            correction=str(item.get("correction", "")),
            explanation=str(item.get("explanation", "")),
        )
        for item in (data.get("grammar_errors") or [])
        if isinstance(item, dict)
    ]

    return CommunicationAnalysisResponse(
        ai_configured=True,
        provider=provider,
        speaking_metrics=metrics,
        scores=CommunicationScores(
            grammar=grammar,
            vocabulary=vocabulary,
            fluency=fluency,
            clarity=clarity,
            relevance=relevance,
            overall=overall,
        ),
        corrected_text=data.get("corrected_text"),
        grammar_errors=errors,
        vocabulary_suggestions=[str(v) for v in (data.get("vocabulary_suggestions") or [])],
        strengths=[str(s) for s in (data.get("strengths") or [])],
        recommendations=[str(r) for r in (data.get("recommendations") or [])],
    )
