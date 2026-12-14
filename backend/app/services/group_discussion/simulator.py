import re
from app.core.firebase_admin import list_user_records, save_user_record
from app.models.advanced_schemas import (
    GDEvaluateResponse,
    GDParticipant,
    GDRespondResponse,
    GDStartResponse,
    GDTurn,
)
from app.services.ai_client import generate_structured_json

DEFAULT_TOPICS = [
    "Should AI tools be allowed in university exams and technical interviews?",
    "Remote work vs. hybrid office culture for early-career software engineers.",
    "Is a degree still essential compared to practical skills and portfolio projects?",
    "Data privacy vs. hyper-personalization in modern educational apps.",
]

DEFAULT_PARTICIPANTS = [
    GDParticipant(
        name="Aarav",
        role="Data-Driven Analyst",
        personality="Logical, calm, relies on evidence and metrics",
        stance="Supports structured policy with measurable outcomes",
    ),
    GDParticipant(
        name="Meera",
        role="People & Ethics Advocate",
        personality="Empathetic, collaborative, focuses on human impact",
        stance="Prioritizes fairness, accessibility, and inclusion",
    ),
    GDParticipant(
        name="Kabir",
        role="Bold Challenger",
        personality="Direct, pragmatic, questions assumptions",
        stance="Challenges consensus with real-world trade-offs",
    ),
]

START_GD_PROMPT = """You are orchestrating a realistic 3-participant virtual group discussion for communication training.
Given the topic and participant personas, generate 1 opening turn per participant (3 turns total, 2-3 sentences each) reflecting their distinct personalities and stances.
Return strictly valid JSON:
{
  "turns": [
    {"speaker": "Aarav", "role": "Data-Driven Analyst", "message": "string"}
  ]
}"""

RESPOND_GD_PROMPT = """You are simulating a live virtual group discussion.
Read the conversation history and the user's latest contribution. Generate 2 natural follow-up turns from two of the AI participants who directly react to, build on, or politely challenge the user's points while staying in character.
Return strictly valid JSON:
{
  "new_turns": [
    {"speaker": "string", "role": "string", "message": "string"}
  ]
}"""

EVALUATE_GD_PROMPT = """You are an assessment coach evaluating a candidate's participation in a group discussion transcript.
Analyze the user's turns (is_user=true) for turn-taking, listening/referencing peers, clarity, argument quality, and respectful disagreement (interruption/politeness).
Return strictly valid JSON:
{
  "scores": {
    "turn_taking": number (0-100),
    "listening": number (0-100),
    "clarity": number (0-100),
    "argument_quality": number (0-100),
    "politeness_and_respect": number (0-100)
  },
  "strengths": ["string"],
  "improvements": ["string"],
  "summary": "string"
}"""


async def start_group_discussion(topic: str | None, user_stance: str) -> GDStartResponse:
    """Start a virtual group discussion with 3 distinct AI personas."""
    chosen_topic = (topic or "").strip() or DEFAULT_TOPICS[0]
    user_prompt = (
        f"Topic: {chosen_topic}\n"
        f"User intended stance: {user_stance}\n"
        f"Participants: {[p.model_dump() for p in DEFAULT_PARTICIPANTS]}"
    )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=START_GD_PROMPT,
        user_prompt=user_prompt,
        temperature=0.5,
    )

    if data is None:
        return GDStartResponse(
            ai_configured=provider is not None,
            provider=provider,
            topic=chosen_topic,
            participants=DEFAULT_PARTICIPANTS,
            turns=[],
            setup_message=err_msg,
        )

    turns = [
        GDTurn(
            speaker=str(t.get("speaker") or "Participant"),
            role=str(t.get("role") or ""),
            is_user=False,
            message=str(t.get("message") or ""),
        )
        for t in (data.get("turns") or [])
        if isinstance(t, dict) and t.get("message")
    ]

    return GDStartResponse(
        ai_configured=True,
        provider=provider,
        topic=chosen_topic,
        participants=DEFAULT_PARTICIPANTS,
        turns=turns,
    )


async def continue_group_discussion(
    topic: str,
    participants: list[GDParticipant],
    history: list[GDTurn],
    user_message: str,
) -> GDRespondResponse:
    """Generate realistic AI peer responses reacting to the user's message."""
    transcript_text = "\n".join(
        f"{'[USER]' if t.is_user else t.speaker}: {t.message}" for t in history[-10:]
    )
    user_prompt = (
        f"Topic: {topic}\n"
        f"Participants: {[p.model_dump() for p in participants]}\n"
        f"Recent discussion:\n{transcript_text}\n\n"
        f"Latest [USER] statement:\n{user_message}"
    )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=RESPOND_GD_PROMPT,
        user_prompt=user_prompt,
        temperature=0.5,
    )

    if data is None:
        return GDRespondResponse(
            ai_configured=provider is not None,
            provider=provider,
            new_turns=[],
            setup_message=err_msg,
        )

    new_turns = [
        GDTurn(
            speaker=str(t.get("speaker") or "Peer"),
            role=str(t.get("role") or ""),
            is_user=False,
            message=str(t.get("message") or ""),
        )
        for t in (data.get("new_turns") or [])
        if isinstance(t, dict) and t.get("message")
    ]

    return GDRespondResponse(
        ai_configured=True,
        provider=provider,
        new_turns=new_turns,
    )


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def evaluate_group_discussion(
    uid: str,
    topic: str,
    history: list[GDTurn],
    save_session: bool = True,
) -> GDEvaluateResponse:
    """Evaluate user's participation in the group discussion and save report to Firestore."""
    user_turns = [t for t in history if t.is_user]
    user_words = sum(len(re.findall(r"\b[\w']+\b", t.message)) for t in user_turns)

    if not user_turns:
        return GDEvaluateResponse(
            ai_configured=True,
            user_turn_count=0,
            user_word_count=0,
            summary="You have not contributed any turn yet. Speak or send at least one message in the discussion before evaluating.",
        )

    transcript = "\n".join(
        f"{'[USER]' if t.is_user else t.speaker}: {t.message}" for t in history
    )
    user_prompt = (
        f"Topic: {topic}\n"
        f"User turns: {len(user_turns)}, Total user words: {user_words}\n"
        f"Full transcript:\n{transcript}"
    )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=EVALUATE_GD_PROMPT,
        user_prompt=user_prompt,
    )

    if data is None:
        return GDEvaluateResponse(
            ai_configured=provider is not None,
            provider=provider,
            user_turn_count=len(user_turns),
            user_word_count=user_words,
            setup_message=err_msg,
        )

    raw_scores = data.get("scores") or {}
    scores = {
        "turn_taking": _clamp(raw_scores.get("turn_taking")),
        "listening": _clamp(raw_scores.get("listening")),
        "clarity": _clamp(raw_scores.get("clarity")),
        "argument_quality": _clamp(raw_scores.get("argument_quality")),
        "politeness_and_respect": _clamp(raw_scores.get("politeness_and_respect")),
    }
    scores["overall"] = round(sum(scores.values()) / 5.0, 2)

    strengths = [str(s) for s in (data.get("strengths") or [])]
    improvements = [str(i) for i in (data.get("improvements") or [])]
    summary = str(data.get("summary") or "")

    discussion_id: str | None = None
    if save_session:
        discussion_id = save_user_record(
            "group_discussions",
            uid,
            {
                "topic": topic,
                "userTurnCount": len(user_turns),
                "userWordCount": user_words,
                "scores": scores,
                "strengths": strengths,
                "improvements": improvements,
                "summary": summary,
            },
            id_field="discussionId",
        )

    return GDEvaluateResponse(
        ai_configured=True,
        provider=provider,
        user_turn_count=len(user_turns),
        user_word_count=user_words,
        scores=scores,
        strengths=strengths,
        improvements=improvements,
        summary=summary,
        discussion_id=discussion_id,
    )


def list_group_discussions(uid: str) -> list[dict]:
    """Return saved group discussion reports for uid."""
    return list_user_records("group_discussions", uid, limit=20)
