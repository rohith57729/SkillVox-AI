from app.models.schemas import GrammarAnalysisResponse, GrammarErrorItem
from app.services.ai_client import generate_structured_json

GRAMMAR_SYSTEM_PROMPT = """You are an expert English communication and grammar coach for students and job seekers.
Analyze the user's text and return strictly valid JSON with this exact schema:
{
  "corrected_text": "string",
  "grammar_score": number (0-100),
  "errors": [
    {"original": "string", "correction": "string", "explanation": "string"}
  ],
  "vocabulary_suggestions": ["string"],
  "feedback": ["string"]
}
Be constructive, accurate, and concise. If there are no errors, return an empty errors array."""


async def analyze_grammar(text: str, question: str | None = None) -> GrammarAnalysisResponse:
    """Analyze text for grammar errors, corrected phrasing, and vocabulary improvements."""
    context_line = f"Prompt/Question: {question}\n" if question else ""
    user_prompt = f"{context_line}User Response:\n{text}"

    provider, data, error_msg = await generate_structured_json(
        system_prompt=GRAMMAR_SYSTEM_PROMPT,
        user_prompt=user_prompt,
    )

    if data is None:
        return GrammarAnalysisResponse(
            ai_configured=provider is not None,
            provider=provider,
            original_text=text,
            setup_message=error_msg,
        )

    raw_errors = data.get("errors") or []
    errors = [
        GrammarErrorItem(
            original=str(item.get("original", "")),
            correction=str(item.get("correction", "")),
            explanation=str(item.get("explanation", "")),
        )
        for item in raw_errors
        if isinstance(item, dict)
    ]

    return GrammarAnalysisResponse(
        ai_configured=True,
        provider=provider,
        original_text=text,
        corrected_text=data.get("corrected_text"),
        errors=errors,
        vocabulary_suggestions=[str(v) for v in (data.get("vocabulary_suggestions") or [])],
        grammar_score=_clamp_score(data.get("grammar_score")),
        feedback=[str(f) for f in (data.get("feedback") or [])],
    )


def _clamp_score(value: object) -> float | None:
    if value is None:
        return None
    try:
        return round(max(0.0, min(100.0, float(value))), 2)
    except (TypeError, ValueError):
        return None
