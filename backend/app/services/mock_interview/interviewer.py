from app.models.schemas import (
    CommunicationScores,
    InterviewEvaluateResponse,
    InterviewQuestionItem,
)
from app.services.ai_client import generate_structured_json
from app.services.communication_analysis.speaking_metrics import compute_speaking_metrics

QUESTION_BANK: list[InterviewQuestionItem] = [
    InterviewQuestionItem(
        id="tech-1",
        category="technical",
        question="Explain a challenging technical bug you debugged recently and how you identified the root cause.",
        focus_area="Problem Solving & Technical Clarity",
    ),
    InterviewQuestionItem(
        id="tech-2",
        category="technical",
        question="How do you design an API so it remains secure, scalable, and easy for frontend apps to consume?",
        focus_area="System Design & Architecture",
    ),
    InterviewQuestionItem(
        id="tech-3",
        category="technical",
        question="Describe the difference between relational and NoSQL databases and when you would choose Firestore.",
        focus_area="Database Modeling",
    ),
    InterviewQuestionItem(
        id="hr-1",
        category="hr",
        question="Tell me about a time you received critical feedback and how you applied it.",
        focus_area="Growth Mindset & Self-Awareness",
    ),
    InterviewQuestionItem(
        id="hr-2",
        category="hr",
        question="Describe a conflict within a team project and how you helped resolve it professionally.",
        focus_area="Teamwork & Conflict Resolution",
    ),
    InterviewQuestionItem(
        id="hr-3",
        category="hr",
        question="Why are you interested in this role and how does it align with your career goals?",
        focus_area="Motivation & Career Alignment",
    ),
    InterviewQuestionItem(
        id="gen-1",
        category="general",
        question="Introduce yourself in 60 seconds, highlighting your background, strengths, and goals.",
        focus_area="Elevator Pitch & Confidence",
    ),
    InterviewQuestionItem(
        id="gen-2",
        category="general",
        question="How do you prioritize tasks when facing multiple tight deadlines?",
        focus_area="Time Management & Structured Thinking",
    ),
    InterviewQuestionItem(
        id="gen-3",
        category="general",
        question="Explain a complex topic from your field in simple terms for a non-technical audience.",
        focus_area="Clarity & Audience Adaptation",
    ),
]

INTERVIEW_SYSTEM_PROMPT = """You are an experienced technical and HR interviewer evaluating a candidate's mock interview answer.
Return strictly valid JSON with this schema:
{
  "scores": {
    "grammar": number (0-100),
    "vocabulary": number (0-100),
    "fluency": number (0-100),
    "clarity": number (0-100),
    "relevance": number (0-100)
  },
  "strengths": ["string"],
  "improvements": ["string"],
  "sample_better_answer": "string"
}
Evaluate structure (e.g., STAR method for behavioral questions), relevance, clarity, and professionalism."""


def get_interview_questions(category: str = "all") -> list[InterviewQuestionItem]:
    """Return curated interview questions filtered by category."""
    if category == "all":
        return QUESTION_BANK
    return [q for q in QUESTION_BANK if q.category == category]


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def evaluate_interview_answer(
    category: str,
    question: str,
    answer_transcript: str,
    duration_seconds: float,
) -> InterviewEvaluateResponse:
    """Evaluate a mock interview answer using speaking metrics + configured LLM."""
    metrics = compute_speaking_metrics(answer_transcript, duration_seconds)
    user_prompt = (
        f"Interview Category: {category}\n"
        f"Question: {question}\n"
        f"Speaking Pace: {metrics.words_per_minute} WPM, Filler Words: {metrics.filler_word_count}\n"
        f"Candidate Answer:\n{answer_transcript}"
    )

    provider, data, error_msg = await generate_structured_json(
        system_prompt=INTERVIEW_SYSTEM_PROMPT,
        user_prompt=user_prompt,
    )

    if data is None:
        return InterviewEvaluateResponse(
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

    return InterviewEvaluateResponse(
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
        strengths=[str(s) for s in (data.get("strengths") or [])],
        improvements=[str(i) for i in (data.get("improvements") or [])],
        sample_better_answer=data.get("sample_better_answer"),
    )
