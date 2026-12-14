from typing import Any

from app.core.config import settings
from app.models.schemas import (
    CommunicationScores,
    GrammarErrorItem,
    SpeakingMetrics,
)
from app.services.ai_client import generate_structured_json
from app.services.communication_analysis.speaking_metrics import compute_speaking_metrics
from app.services.pronunciation_analysis.assessor import (
    AZURE_SETUP_MESSAGE,
    assess_pronunciation,
)
from app.services.speech_analytics.analytics import analyze_speech_detailed

LIVE_RECORDING_TOPICS: dict[str, list[str]] = {
    "interviews": [
        "Tell me about yourself, your technical strengths, and the role you are targeting.",
        "Describe a challenging bug or project problem you solved and what impact it made.",
        "Tell me about a time you received critical feedback and how you improved from it.",
        "Why should we hire you for this position over other strong candidates?",
    ],
    "presentations": [
        "Deliver a 60-second elevator pitch for your final-year project or startup idea.",
        "Explain a complex technical concept in clear language for a non-technical audience.",
        "Present the business value and architecture of an application you built recently.",
        "Summarize quarterly results and top 3 action priorities for your team.",
    ],
    "debates": [
        "Should AI coding assistants be allowed in university exams and technical interviews?",
        "Remote work vs hybrid office collaboration: which builds stronger early-career teams?",
        "Should soft skills carry equal weight to technical skills in engineering hiring?",
        "Does automation create more opportunities than it replaces for graduates?",
    ],
    "general": [
        "Speak for 45-60 seconds about a habit or skill that transformed your productivity.",
        "Describe how clear communication helped prevent a misunderstanding in a team.",
        "Share your short-term learning goals for the next 90 days and how you track progress.",
        "Describe a memorable experience that taught you leadership or adaptability.",
    ],
}

LIVE_ANALYSIS_SYSTEM_PROMPT = """You are SkillVox AI's real-time speech and communication performance coach.
Given the speaking topic category, topic prompt, transcript, measured speaking metrics (WPM, duration, filler words, repeated words, hedging), return strictly valid JSON:
{
  "scores": {
    "grammar": number (0-100),
    "vocabulary": number (0-100),
    "fluency": number (0-100),
    "clarity": number (0-100),
    "relevance": number (0-100)
  },
  "corrected_text": "string (polished version preserving speaker intent)",
  "grammar_errors": [
    {"original": "string", "correction": "string", "explanation": "string"}
  ],
  "vocabulary_suggestions": ["string (stronger word/phrase upgrade based on transcript)"],
  "pronunciation_tips": ["string (specific articulation/stress tips for tricky words actually spoken in transcript)"],
  "strengths": ["string"],
  "recommendations": ["string"],
  "performance_summary": "string (2-3 sentence personalized performance report)"
}
Base every score and observation strictly on evidence in the transcript and measured metrics. Never invent mistakes not present in the transcript."""


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def analyze_live_recording(
    *,
    topic_category: str,
    topic: str,
    transcript: str,
    duration_seconds: float,
    audio_bytes: bytes | None = None,
    filename: str = "recording.webm",
    content_type: str = "audio/webm",
) -> dict[str, Any]:
    """Run real speaking analytics, pronunciation assessment (when Azure is configured), and AI feedback."""
    metrics: SpeakingMetrics = compute_speaking_metrics(transcript, duration_seconds)
    speech_analytics = analyze_speech_detailed(
        transcript=transcript,
        duration_seconds=duration_seconds,
    )

    pronunciation_payload: dict[str, Any] = {
        "configured": settings.is_azure_speech_configured,
        "mode": "unconfigured",
        "accuracy_score": None,
        "fluency_score": None,
        "prosody_score": None,
        "completeness_score": None,
        "word_match_ratio": None,
        "feedback": [],
        "setup_message": None if settings.is_azure_speech_configured else AZURE_SETUP_MESSAGE,
    }

    if audio_bytes and settings.is_azure_speech_configured:
        pron = await assess_pronunciation(
            audio_bytes=audio_bytes,
            expected_text=transcript,
            filename=filename,
            content_type=content_type,
        )
        pronunciation_payload = {
            "configured": pron.pronunciation_service_configured,
            "mode": pron.assessment_mode,
            "accuracy_score": pron.accuracy_score,
            "fluency_score": pron.fluency_score,
            "prosody_score": pron.prosody_score,
            "completeness_score": pron.completeness_score,
            "word_match_ratio": pron.word_match_ratio,
            "feedback": pron.feedback,
            "setup_message": pron.setup_message,
        }

    user_prompt = (
        f"Topic Category: {topic_category}\n"
        f"Topic Prompt: {topic}\n"
        f"Duration (seconds): {metrics.duration_seconds}\n"
        f"Word count: {metrics.word_count}\n"
        f"Words per minute: {metrics.words_per_minute}\n"
        f"Filler words count: {metrics.filler_word_count} ({', '.join(metrics.filler_words_found) or 'none'})\n"
        f"Hedging count: {speech_analytics.hedging_count} ({', '.join(speech_analytics.hedging_phrases_found) or 'none'})\n"
        f"Repeated words: {', '.join(speech_analytics.repeated_words) or 'none'}\n"
        f"Transcript:\n{transcript}"
    )

    provider, data, error_msg = await generate_structured_json(
        system_prompt=LIVE_ANALYSIS_SYSTEM_PROMPT,
        user_prompt=user_prompt,
    )

    if data is None:
        return {
            "ai_configured": provider is not None,
            "provider": provider,
            "setup_message": error_msg,
            "topic_category": topic_category,
            "topic": topic,
            "transcript": transcript,
            "speaking_metrics": metrics.model_dump(),
            "speech_analytics": speech_analytics.model_dump(),
            "pronunciation": pronunciation_payload,
            "scores": None,
            "corrected_text": None,
            "grammar_errors": [],
            "vocabulary_suggestions": [],
            "pronunciation_tips": [],
            "strengths": [],
            "recommendations": [],
            "performance_summary": None,
        }

    raw_scores = data.get("scores") or {}
    grammar = _clamp(raw_scores.get("grammar"))
    vocabulary = _clamp(raw_scores.get("vocabulary"))
    fluency = _clamp(raw_scores.get("fluency"))
    clarity = _clamp(raw_scores.get("clarity"))
    relevance = _clamp(raw_scores.get("relevance"))
    overall = round((grammar + vocabulary + fluency + clarity + relevance) / 5.0, 2)

    scores = CommunicationScores(
        grammar=grammar,
        vocabulary=vocabulary,
        fluency=fluency,
        clarity=clarity,
        relevance=relevance,
        overall=overall,
    )

    errors = [
        GrammarErrorItem(
            original=str(item.get("original", "")),
            correction=str(item.get("correction", "")),
            explanation=str(item.get("explanation", "")),
        ).model_dump()
        for item in (data.get("grammar_errors") or [])
        if isinstance(item, dict)
    ]

    return {
        "ai_configured": True,
        "provider": provider,
        "setup_message": None,
        "topic_category": topic_category,
        "topic": topic,
        "transcript": transcript,
        "speaking_metrics": metrics.model_dump(),
        "speech_analytics": speech_analytics.model_dump(),
        "pronunciation": pronunciation_payload,
        "scores": scores.model_dump(),
        "corrected_text": data.get("corrected_text"),
        "grammar_errors": errors,
        "vocabulary_suggestions": [
            str(v) for v in (data.get("vocabulary_suggestions") or [])
        ],
        "pronunciation_tips": [
            str(p) for p in (data.get("pronunciation_tips") or [])
        ],
        "strengths": [str(s) for s in (data.get("strengths") or [])],
        "recommendations": [str(r) for r in (data.get("recommendations") or [])],
        "performance_summary": data.get("performance_summary"),
    }


def build_live_before_after(sessions: list[dict[str, Any]]) -> dict[str, Any]:
    """Compare earliest (or previous) vs latest live recording sessions with real deltas."""
    scored = [s for s in sessions if isinstance(s.get("scores"), dict)]
    if len(scored) < 2:
        return {
            "has_enough_sessions": False,
            "total_recordings": len(sessions),
            "summary": (
                "Complete at least 2 live recording analyses to unlock Before vs After comparison."
            ),
            "metric_deltas": [],
        }

    # list_user_records returns newest-first -> index 0 is latest, index 1 is previous
    latest = scored[0]
    previous = scored[1]
    latest_scores = latest.get("scores") or {}
    prev_scores = previous.get("scores") or {}
    latest_metrics = latest.get("metrics") or latest.get("speaking_metrics") or {}
    prev_metrics = previous.get("metrics") or previous.get("speaking_metrics") or {}

    def _make_delta(
        label: str,
        prev_val: object,
        curr_val: object,
        lower_is_better: bool = False,
    ) -> dict[str, Any]:
        p = round(float(prev_val or 0.0), 2)
        c = round(float(curr_val or 0.0), 2)
        delta = round(c - p, 2)
        pct = round(((c - p) / p) * 100.0, 1) if p > 0 else None
        improved = (delta <= 0) if lower_is_better else (delta >= 0)
        return {
            "metric": label,
            "previous_value": p,
            "current_value": c,
            "delta": delta,
            "improvement_percent": pct,
            "improved": improved,
        }

    deltas = [
        _make_delta("Overall Score", prev_scores.get("overall"), latest_scores.get("overall")),
        _make_delta("Grammar", prev_scores.get("grammar"), latest_scores.get("grammar")),
        _make_delta("Fluency", prev_scores.get("fluency"), latest_scores.get("fluency")),
        _make_delta("Vocabulary", prev_scores.get("vocabulary"), latest_scores.get("vocabulary")),
        _make_delta("Clarity", prev_scores.get("clarity"), latest_scores.get("clarity")),
        _make_delta(
            "Speaking Pace (WPM)",
            prev_metrics.get("words_per_minute"),
            latest_metrics.get("words_per_minute"),
        ),
        _make_delta(
            "Filler Words",
            prev_metrics.get("filler_word_count"),
            latest_metrics.get("filler_word_count"),
            lower_is_better=True,
        ),
    ]

    overall_delta = deltas[0]["delta"]
    direction = "improved" if overall_delta > 0 else ("changed" if overall_delta < 0 else "held steady")
    return {
        "has_enough_sessions": True,
        "total_recordings": len(sessions),
        "previous_topic": previous.get("question") or previous.get("topic") or "Previous recording",
        "current_topic": latest.get("question") or latest.get("topic") or "Latest recording",
        "summary": (
            f"Overall communication score {direction} by {overall_delta:+.1f} pts "
            f"({deltas[0]['previous_value']:.0f}% -> {deltas[0]['current_value']:.0f}%)."
        ),
        "metric_deltas": deltas,
    }
