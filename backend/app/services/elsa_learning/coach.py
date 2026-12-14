from app.models.platform_schemas import (
    ElsaPhoneticsResponse,
    ExamEvaluateResponse,
)
from app.services.ai_client import generate_structured_json
from app.services.pronunciation_analysis.assessor import compute_word_match_ratio

PHONETICS_SYSTEM_PROMPT = """You are an ELSA-inspired English pronunciation, syllable, word stress, and intonation coach.
Respect the user's chosen reference accent ('en-US' American, 'en-GB' British, or 'en-AU' Australian) without treating intelligible regional accents as wrong.
Return strictly valid JSON:
{
  "phonetic_ipa": "string",
  "syllable_breakdown": ["string"],
  "word_stress_guide": ["string"],
  "intonation_pattern": "string (explain rising/falling pitch and sentence stress)",
  "sound_tips": ["string"],
  "practice_drills": ["string"]
}"""

VOCAB_SYSTEM_PROMPT = """You are an AI workplace and academic vocabulary coach.
Return strictly valid JSON:
{
  "daily_words": [
    {
      "word": "string",
      "part_of_speech": "string",
      "meaning": "string",
      "synonyms": ["string"],
      "workplace_example": "string"
    }
  ]
}
Generate 5 high-value professional words tailored to the requested topic and level."""

EXAM_PROMPT_SYSTEM = """You are an English exam prep coach for IELTS, TOEFL, or TOEIC.
Return strictly valid JSON:
{
  "prompts": [
    {"id": "ex1", "part": "string", "prompt": "string", "tips": "string"}
  ]
}
Generate 3 realistic practice prompts for the requested exam and skill."""

EXAM_EVAL_SYSTEM = """You are evaluating a learner's practice attempt for IELTS, TOEFL, or TOEIC.
Always treat this strictly as practice feedback, never an official test score.
Return strictly valid JSON:
{
  "estimated_practice_band": "string (e.g. 'Practice Band ~6.5-7.0 (Estimate)')",
  "scores": {
    "fluency_and_coherence": number (0-100),
    "lexical_resource": number (0-100),
    "grammatical_accuracy": number (0-100),
    "task_achievement": number (0-100)
  },
  "strengths": ["string"],
  "improvements": ["string"],
  "model_response": "string"
}"""


async def analyze_phonetics_and_intonation(
    text: str,
    accent: str,
    spoken_transcript: str | None = None,
) -> ElsaPhoneticsResponse:
    """Provide IPA, syllable breakdown, word stress, intonation guide, and drill sentences."""
    word_note: str | None = None
    if spoken_transcript and spoken_transcript.strip():
        ratio = compute_word_match_ratio(text, spoken_transcript)
        word_note = (
            f"Transcript word match: {ratio}% (comparing recognized words '{spoken_transcript}' "
            f"against '{text}'; phoneme scoring requires Azure Speech)."
        )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=PHONETICS_SYSTEM_PROMPT,
        user_prompt=f"Target English Accent: {accent}\nTarget Phrase/Word:\n{text}",
    )

    if data is None:
        return ElsaPhoneticsResponse(
            ai_configured=provider is not None,
            provider=provider,
            accent=accent,
            text=text,
            word_comparison_note=word_note,
            setup_message=err_msg,
        )

    return ElsaPhoneticsResponse(
        ai_configured=True,
        provider=provider,
        accent=accent,
        text=text,
        phonetic_ipa=data.get("phonetic_ipa"),
        syllable_breakdown=[str(s) for s in (data.get("syllable_breakdown") or [])],
        word_stress_guide=[str(w) for w in (data.get("word_stress_guide") or [])],
        intonation_pattern=data.get("intonation_pattern"),
        sound_tips=[str(t) for t in (data.get("sound_tips") or [])],
        practice_drills=[str(d) for d in (data.get("practice_drills") or [])],
        word_comparison_note=word_note,
    )


async def generate_daily_vocabulary(topic: str, level: str) -> dict:
    """Generate 5 workplace/professional vocabulary words with meanings, synonyms & examples."""
    provider, data, err_msg = await generate_structured_json(
        system_prompt=VOCAB_SYSTEM_PROMPT,
        user_prompt=f"Topic: {topic}\nLearner Level: {level}",
    )
    if data is None:
        return {"ai_configured": False, "daily_words": [], "setup_message": err_msg}
    return {
        "ai_configured": True,
        "provider": provider,
        "daily_words": data.get("daily_words") or [],
    }


async def generate_exam_prompts(exam: str, task_type: str) -> dict:
    """Generate IELTS, TOEFL, or TOEIC practice prompts."""
    provider, data, err_msg = await generate_structured_json(
        system_prompt=EXAM_PROMPT_SYSTEM,
        user_prompt=f"Exam: {exam}\nTask Type: {task_type}",
    )
    if data is None:
        return {"ai_configured": False, "prompts": [], "setup_message": err_msg}
    return {
        "ai_configured": True,
        "provider": provider,
        "exam": exam,
        "prompts": data.get("prompts") or [],
    }


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def evaluate_exam_attempt(
    exam: str,
    task_type: str,
    prompt: str,
    response_text: str,
    duration_seconds: float,
) -> ExamEvaluateResponse:
    """Evaluate a practice IELTS/TOEFL/TOEIC response with explicit non-official disclaimer."""
    provider, data, err_msg = await generate_structured_json(
        system_prompt=EXAM_EVAL_SYSTEM,
        user_prompt=(
            f"Exam: {exam}\nTask: {task_type}\nDuration: {duration_seconds}s\n"
            f"Prompt: {prompt}\nResponse:\n{response_text}"
        ),
    )
    if data is None:
        return ExamEvaluateResponse(
            ai_configured=provider is not None,
            provider=provider,
            exam=exam,
            setup_message=err_msg,
        )

    raw_scores = data.get("scores") or {}
    scores = {
        "fluency_and_coherence": _clamp(raw_scores.get("fluency_and_coherence")),
        "lexical_resource": _clamp(raw_scores.get("lexical_resource")),
        "grammatical_accuracy": _clamp(raw_scores.get("grammatical_accuracy")),
        "task_achievement": _clamp(raw_scores.get("task_achievement")),
    }
    return ExamEvaluateResponse(
        ai_configured=True,
        provider=provider,
        exam=exam,
        estimated_practice_band=data.get("estimated_practice_band"),
        scores=scores,
        strengths=[str(s) for s in (data.get("strengths") or [])],
        improvements=[str(i) for i in (data.get("improvements") or [])],
        model_response=data.get("model_response"),
    )
