import random
from typing import Any

from app.core.firebase_admin import save_practice_session_and_update_progress
from app.models.lab_schemas import LabEvaluationResponse
from app.services.advanced_lab.lab_store import (
    rebuild_digital_twin_and_heatmap,
    save_lab_report,
)
from app.services.ai_client import generate_structured_json
from app.services.communication_analysis.speaking_metrics import compute_speaking_metrics

FALLBACK_IMPROMPTU_TOPICS = [
    "Why failure can be a better teacher than instant success.",
    "One technology trend that will reshape student careers in the next five years.",
    "The difference between being busy and being productive.",
    "How teamwork changes when everyone works remotely.",
    "Why clear communication matters as much as technical skill.",
]

IMPROMPTU_EVAL_PROMPT = """You are evaluating a 60-second impromptu speech.
Return strictly valid JSON:
{
  "scores": {
    "fluency": number (0-100),
    "pronunciation_clarity": number (0-100),
    "grammar": number (0-100),
    "vocabulary": number (0-100),
    "relevance": number (0-100)
  },
  "strengths": ["string"],
  "weaknesses": ["string"],
  "suggestions": ["string"],
  "summary": "string"
}"""

LISTENING_GEN_PROMPT = """You are creating an Active Listening Trainer exercise.
Generate a realistic spoken passage (4-6 sentences) at the requested difficulty, 2 multiple-choice comprehension questions with 4 options and correct index (0-3), and 1 open spoken summary question.
Return strictly valid JSON:
{
  "title": "string",
  "passage": "string",
  "mcqs": [
    {"question": "string", "options": ["string", "string", "string", "string"], "correct_index": 0}
  ],
  "spoken_question": "string"
}"""

LISTENING_EVAL_PROMPT = """Evaluate the user's spoken/written answer against the listening passage and question.
Return strictly valid JSON:
{
  "comprehension_score": number (0-100),
  "relevance_score": number (0-100),
  "strengths": ["string"],
  "weaknesses": ["string"],
  "suggestions": ["string"],
  "summary": "string"
}"""


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def get_impromptu_topic() -> dict[str, Any]:
    provider, data, _err = await generate_structured_json(
        system_prompt='Generate 1 engaging 60-second impromptu speaking topic for a student or job seeker. Return JSON: {"topic": "string", "tip": "string"}',
        user_prompt="Generate a fresh impromptu speaking topic.",
        temperature=0.8,
    )
    if data and data.get("topic"):
        return {"topic": str(data["topic"]), "tip": str(data.get("tip") or ""), "ai_generated": True}
    return {
        "topic": random.choice(FALLBACK_IMPROMPTU_TOPICS),
        "tip": "Use a 3-part structure: Opening point, 1 concrete example, crisp takeaway.",
        "ai_generated": False,
    }


async def evaluate_impromptu_60s(
    uid: str,
    topic: str,
    transcript: str,
    duration_seconds: float,
) -> LabEvaluationResponse:
    metrics = compute_speaking_metrics(transcript, duration_seconds)
    provider, data, err = await generate_structured_json(
        system_prompt=IMPROMPTU_EVAL_PROMPT,
        user_prompt=(
            f"Topic: {topic}\nDuration: {duration_seconds}s | WPM: {metrics.words_per_minute} | "
            f"Fillers: {metrics.filler_word_count}\nTranscript:\n{transcript}"
        ),
    )
    if data is None:
        return LabEvaluationResponse(
            ai_configured=provider is not None,
            provider=provider,
            module="impromptu_60s",
            speaking_metrics=metrics,
            setup_message=err,
        )

    raw_scores = data.get("scores") or {}
    scores = {
        "fluency": _clamp(raw_scores.get("fluency")),
        "pronunciation_clarity": _clamp(raw_scores.get("pronunciation_clarity")),
        "grammar": _clamp(raw_scores.get("grammar")),
        "vocabulary": _clamp(raw_scores.get("vocabulary")),
        "relevance": _clamp(raw_scores.get("relevance")),
    }
    overall = round(sum(scores.values()) / 5.0, 2)

    session_id, _ = save_practice_session_and_update_progress(
        uid,
        {
            "type": "communication",
            "subtype": "impromptu_60s",
            "question": f"60s Impromptu: {topic}",
            "transcribedText": transcript,
            "durationSeconds": duration_seconds,
            "speakingMetrics": metrics.model_dump(),
            "scores": {
                "grammar": scores["grammar"],
                "vocabulary": scores["vocabulary"],
                "fluency": scores["fluency"],
                "clarity": scores["pronunciation_clarity"],
                "relevance": scores["relevance"],
                "overall": overall,
            },
            "feedback": {
                "strengths": data.get("strengths") or [],
                "recommendations": data.get("suggestions") or [],
            },
        },
    )

    try:
        await rebuild_digital_twin_and_heatmap(uid, use_ai=False)
    except Exception:
        pass

    return LabEvaluationResponse(
        ai_configured=True,
        provider=provider,
        module="impromptu_60s",
        overall_score=overall,
        scores=scores,
        speaking_metrics=metrics,
        strengths=[str(s) for s in (data.get("strengths") or [])],
        weaknesses=[str(w) for w in (data.get("weaknesses") or [])],
        suggestions=[str(s) for s in (data.get("suggestions") or [])],
        summary=str(data.get("summary") or ""),
        report_id=session_id,
    )


async def generate_listening_exercise(difficulty: str, context: str) -> dict[str, Any]:
    provider, data, err = await generate_structured_json(
        system_prompt=LISTENING_GEN_PROMPT,
        user_prompt=f"Difficulty: {difficulty}\nContext: {context}",
        temperature=0.6,
    )
    if data is None:
        return {"ai_configured": provider is not None, "setup_message": err}
    return {"ai_configured": True, "provider": provider, "difficulty": difficulty, **data}


async def evaluate_listening_exercise(
    uid: str,
    difficulty: str,
    passage: str,
    mcq_answers: list[dict[str, Any]],
    spoken_question: str,
    spoken_user_answer: str,
) -> LabEvaluationResponse:
    total_mcq = len(mcq_answers)
    correct_mcq = sum(
        1 for m in mcq_answers if int(m.get("selected_index", -1)) == int(m.get("correct_index", -2))
    )
    mcq_score = round((correct_mcq / total_mcq) * 100.0, 2) if total_mcq > 0 else 100.0

    provider, data, err = await generate_structured_json(
        system_prompt=LISTENING_EVAL_PROMPT,
        user_prompt=(
            f"Passage:\n{passage}\n\nOpen Question: {spoken_question}\nUser Answer:\n{spoken_user_answer}"
        ),
    )
    if data is None:
        return LabEvaluationResponse(
            ai_configured=provider is not None,
            provider=provider,
            module="listening",
            scores={"mcq_accuracy": mcq_score},
            setup_message=err,
        )

    comp = _clamp(data.get("comprehension_score"))
    rel = _clamp(data.get("relevance_score"))
    overall = round((mcq_score + comp + rel) / 3.0, 2)
    next_difficulty = (
        "advanced" if (difficulty == "intermediate" and overall >= 80) else (
            "intermediate" if (difficulty == "beginner" and overall >= 75) else difficulty
        )
    )

    scores = {
        "mcq_accuracy": mcq_score,
        "comprehension": comp,
        "relevance": rel,
    }
    report_id = save_lab_report(
        uid,
        "listening",
        {
            "title": f"Listening ({difficulty})",
            "difficulty": difficulty,
            "recommendedNextDifficulty": next_difficulty,
            "overallScore": overall,
            "scores": scores,
            "strengths": data.get("strengths") or [],
            "weaknesses": data.get("weaknesses") or [],
            "suggestions": data.get("suggestions") or [],
            "summary": str(data.get("summary") or ""),
        },
    )

    try:
        await rebuild_digital_twin_and_heatmap(uid, use_ai=False)
    except Exception:
        pass

    return LabEvaluationResponse(
        ai_configured=True,
        provider=provider,
        module="listening",
        overall_score=overall,
        scores={**scores},
        strengths=[str(s) for s in (data.get("strengths") or [])],
        weaknesses=[str(w) for w in (data.get("weaknesses") or [])],
        suggestions=[str(s) for s in (data.get("suggestions") or [])] + [
            f"Recommended next listening level: {next_difficulty}."
        ],
        summary=str(data.get("summary") or ""),
        report_id=report_id,
    )
