from app.core.firebase_admin import list_user_records, save_user_record
from app.models.advanced_schemas import StarAnalysisResponse, StarSectionEvaluation
from app.services.ai_client import generate_structured_json

STAR_SYSTEM_PROMPT = """You are an interview communication coach specializing in the STAR method (Situation, Task, Action, Result).
Evaluate the candidate's answer strictly and return valid JSON:
{
  "overall_score": number (0-100),
  "sections": {
    "situation": {"present": boolean, "score": number (0-100), "feedback": "string"},
    "task": {"present": boolean, "score": number (0-100), "feedback": "string"},
    "action": {"present": boolean, "score": number (0-100), "feedback": "string"},
    "result": {"present": boolean, "score": number (0-100), "feedback": "string"}
  },
  "missing_sections": ["Situation" | "Task" | "Action" | "Result"],
  "improved_answer": "string",
  "suggestions": ["string"]
}
Preserve factual details from the user's original answer while structuring it cleanly."""


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def analyze_star_structure(
    uid: str,
    question: str,
    answer_text: str,
    save_session: bool = True,
) -> StarAnalysisResponse:
    """Analyze an interview answer against Situation, Task, Action, Result."""
    provider, data, err_msg = await generate_structured_json(
        system_prompt=STAR_SYSTEM_PROMPT,
        user_prompt=f"Interview Question: {question}\n\nCandidate Answer:\n{answer_text}",
    )

    if data is None:
        return StarAnalysisResponse(
            ai_configured=provider is not None,
            provider=provider,
            original_answer=answer_text,
            setup_message=err_msg,
        )

    raw_sections = data.get("sections") or {}
    sections: dict[str, StarSectionEvaluation] = {}
    for key in ("situation", "task", "action", "result"):
        item = raw_sections.get(key) or {}
        sections[key] = StarSectionEvaluation(
            present=bool(item.get("present", False)),
            score=_clamp(item.get("score")),
            feedback=str(item.get("feedback") or ""),
        )

    missing = [str(m) for m in (data.get("missing_sections") or [])]
    overall = _clamp(data.get("overall_score"))
    improved = str(data.get("improved_answer") or "")
    suggestions = [str(s) for s in (data.get("suggestions") or [])]

    analysis_id: str | None = None
    if save_session:
        analysis_id = save_user_record(
            "star_analyses",
            uid,
            {
                "question": question,
                "originalAnswer": answer_text,
                "overallScore": overall,
                "sections": {k: v.model_dump() for k, v in sections.items()},
                "missingSections": missing,
                "improvedAnswer": improved,
                "suggestions": suggestions,
            },
            id_field="analysisId",
        )

    return StarAnalysisResponse(
        ai_configured=True,
        provider=provider,
        original_answer=answer_text,
        overall_score=overall,
        sections=sections,
        missing_sections=missing,
        improved_answer=improved,
        suggestions=suggestions,
        analysis_id=analysis_id,
    )


def list_star_analyses(uid: str) -> list[dict]:
    """Return recent STAR analyses for uid."""
    return list_user_records("star_analyses", uid, limit=15)
