from datetime import datetime, timedelta, timezone
from typing import Literal

from app.core.firebase_admin import (
    get_user_document,
    get_user_progress,
    list_user_records,
    save_user_record,
    set_user_document,
)
from app.models.advanced_schemas import (
    CompleteChallengeResponse,
    DailyChallengeItem,
    DailyChallengesResponse,
)
from app.services.ai_client import generate_structured_json

CHALLENGE_GEN_PROMPT = """You are an adaptive communication coach creating today's daily challenges.
Return strictly valid JSON containing ALL 4 distinct challenges (one each for vocabulary, speaking, pronunciation, and interview — never fewer than 4 items):
{
  "challenges": [
    {
      "id": "ch-vocab",
      "type": "vocabulary",
      "title": "string",
      "prompt": "string",
      "target_weakness": "string"
    },
    {
      "id": "ch-speak",
      "type": "speaking",
      "title": "string",
      "prompt": "string",
      "target_weakness": "string"
    },
    {
      "id": "ch-pron",
      "type": "pronunciation",
      "title": "string",
      "prompt": "string",
      "target_weakness": "string"
    },
    {
      "id": "ch-int",
      "type": "interview",
      "title": "string",
      "prompt": "string",
      "target_weakness": "string"
    }
  ]
}"""

CHALLENGE_EVAL_PROMPT = """You are evaluating a learner's response to a daily communication challenge.
Return strictly valid JSON:
{
  "score": number (0-100),
  "feedback": "string"
}
Give specific, encouraging feedback focused on accuracy, clarity, and impact."""


def _today_key() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _select_difficulty(progress: dict | None) -> Literal["beginner", "intermediate", "advanced"]:
    overall = float((progress or {}).get("overallScore") or 0.0)
    completed = int((progress or {}).get("completedSessions") or 0)
    if completed < 2 or overall < 60:
        return "beginner"
    if overall < 82:
        return "intermediate"
    return "advanced"


def _fallback_challenges(
    difficulty: Literal["beginner", "intermediate", "advanced"],
    weaknesses: list[str],
) -> list[DailyChallengeItem]:
    primary_weakness = weaknesses[0] if weaknesses else "general clarity"
    return [
        DailyChallengeItem(
            id="ch-vocab",
            type="vocabulary",
            difficulty=difficulty,
            title="Professional Vocabulary Upgrade",
            prompt="Rewrite: 'I did many good things in my college project and helped everyone finish fast.' using stronger action verbs.",
            target_weakness=primary_weakness,
        ),
        DailyChallengeItem(
            id="ch-speak",
            type="speaking",
            difficulty=difficulty,
            title="45-Second Crisp Explanation",
            prompt="Explain one technical or academic concept you learned this week without using filler words.",
            target_weakness=primary_weakness,
        ),
        DailyChallengeItem(
            id="ch-pron",
            type="pronunciation",
            difficulty=difficulty,
            title="Articulation & Clarity Sentence",
            prompt="Read aloud clearly: 'Consistent collaboration and structured problem-solving drive reliable results.'",
            target_weakness="pronunciation",
        ),
        DailyChallengeItem(
            id="ch-int",
            type="interview",
            difficulty=difficulty,
            title="Mini Interview Pitch",
            prompt="Answer in 3 sentences: What makes you a strong candidate for your target role?",
            target_weakness="interview readiness",
        ),
    ]


def _ensure_four_challenges(
    generated: list[DailyChallengeItem],
    difficulty: Literal["beginner", "intermediate", "advanced"],
    weaknesses: list[str],
) -> list[DailyChallengeItem]:
    """Ensure all 4 challenge categories are present even if LLM returned a partial list."""
    by_type: dict[str, DailyChallengeItem] = {}
    for item in generated:
        if item.type not in by_type:
            by_type[item.type] = item

    for fallback in _fallback_challenges(difficulty, weaknesses):
        if fallback.type not in by_type:
            by_type[fallback.type] = fallback

    order = ["vocabulary", "speaking", "pronunciation", "interview"]
    return [by_type[t] for t in order if t in by_type]


async def get_daily_challenges(uid: str, force_refresh: bool = False) -> DailyChallengesResponse:
    """Return or generate today's 4 adaptive challenges and streak metadata."""
    today = _today_key()
    progress = get_user_progress(uid)
    weakness_doc = get_user_document("weakness_reports", uid) or {}
    weaknesses = [str(w) for w in (weakness_doc.get("weaknesses") or [])]
    difficulty = _select_difficulty(progress)

    state = get_user_document("daily_challenges", uid) or {}
    streak_days = int(state.get("streakDays") or 0)
    total_completed = int(state.get("totalCompleted") or 0)
    last_completed_date = state.get("lastCompletedDate")
    history = list_user_records("challenge_history", uid, limit=15)

    # Reuse today's saved challenges only if not explicitly refreshing and all 4 are present
    if (
        not force_refresh
        and state.get("dateKey") == today
        and isinstance(state.get("challenges"), list)
        and len(state["challenges"]) >= 4
    ):
        challenges = [DailyChallengeItem(**c) for c in state["challenges"]]
        return DailyChallengesResponse(
            date_key=today,
            difficulty=state.get("difficulty", difficulty),
            streak_days=streak_days,
            total_completed=total_completed,
            challenges=challenges,
            history=history,
            ai_configured=bool(state.get("aiConfigured", False)),
        )

    previous_titles = [
        str(c.get("title") or "")
        for c in (state.get("challenges") or [])
        if isinstance(c, dict) and c.get("title")
    ]
    prompt = (
        f"Difficulty: {difficulty}\n"
        f"Detected weaknesses: {weaknesses or ['fluency', 'clarity']}\n"
        f"Current overall score: {(progress or {}).get('overallScore', 0)}\n"
        f"Avoid repeating these earlier prompts if refreshing: {previous_titles}"
    )
    provider, data, err_msg = await generate_structured_json(
        system_prompt=CHALLENGE_GEN_PROMPT,
        user_prompt=prompt,
    )

    if data and isinstance(data.get("challenges"), list):
        parsed = [
            DailyChallengeItem(
                id=str(c.get("id") or f"ch-{idx}"),
                type=c.get("type") if c.get("type") in {"vocabulary", "speaking", "pronunciation", "interview"} else "speaking",
                difficulty=difficulty,
                title=str(c.get("title") or "Daily Challenge"),
                prompt=str(c.get("prompt") or ""),
                target_weakness=str(c.get("target_weakness") or "communication"),
                completed=False,
            )
            for idx, c in enumerate(data["challenges"])
            if isinstance(c, dict) and c.get("prompt")
        ]
        challenges = _ensure_four_challenges(parsed, difficulty, weaknesses)
        ai_ok = True
    else:
        challenges = _fallback_challenges(difficulty, weaknesses)
        ai_ok = False

    set_user_document(
        "daily_challenges",
        uid,
        {
            "dateKey": today,
            "lastCompletedDate": last_completed_date,
            "difficulty": difficulty,
            "streakDays": streak_days,
            "totalCompleted": total_completed,
            "challenges": [c.model_dump() for c in challenges],
            "aiConfigured": ai_ok,
        },
    )

    return DailyChallengesResponse(
        date_key=today,
        difficulty=difficulty,
        streak_days=streak_days,
        total_completed=total_completed,
        challenges=challenges,
        history=history,
        ai_configured=ai_ok,
        setup_message=err_msg if not ai_ok else None,
    )


async def complete_daily_challenge(
    uid: str,
    challenge_id: str,
    challenge_type: str,
    prompt: str,
    response_text: str,
    duration_seconds: float,
) -> CompleteChallengeResponse:
    """Evaluate a daily challenge submission, update completion & streak in Firestore."""
    today = _today_key()
    yesterday = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%d")

    provider, data, err_msg = await generate_structured_json(
        system_prompt=CHALLENGE_EVAL_PROMPT,
        user_prompt=(
            f"Challenge type: {challenge_type}\n"
            f"Prompt: {prompt}\n"
            f"Duration: {duration_seconds}s\n"
            f"Learner Response:\n{response_text}"
        ),
    )

    score: float | None = None
    feedback = ""
    if data is not None:
        try:
            score = round(max(0.0, min(100.0, float(data.get("score", 0.0)))), 2)
        except (TypeError, ValueError):
            score = None
        feedback = str(data.get("feedback") or "")

    state = get_user_document("daily_challenges", uid) or {}
    challenges = state.get("challenges") or []
    already_completed = False
    for ch in challenges:
        if isinstance(ch, dict) and ch.get("id") == challenge_id:
            already_completed = bool(ch.get("completed"))
            ch["completed"] = True

    last_completed_date = state.get("lastCompletedDate")
    streak_days = int(state.get("streakDays") or 0)
    total_completed = int(state.get("totalCompleted") or 0)

    if last_completed_date != today:
        streak_days = streak_days + 1 if last_completed_date == yesterday else 1
        last_completed_date = today

    if not already_completed:
        total_completed += 1

    set_user_document(
        "daily_challenges",
        uid,
        {
            "dateKey": today,
            "lastCompletedDate": last_completed_date,
            "streakDays": streak_days,
            "totalCompleted": total_completed,
            "challenges": challenges,
        },
    )

    save_user_record(
        "challenge_history",
        uid,
        {
            "challengeId": challenge_id,
            "challengeType": challenge_type,
            "prompt": prompt,
            "responseText": response_text,
            "score": score,
            "feedback": feedback,
            "dateKey": today,
        },
        id_field="entryId",
    )

    return CompleteChallengeResponse(
        ai_configured=data is not None,
        provider=provider,
        challenge_id=challenge_id,
        score=score,
        feedback=feedback,
        streak_days=streak_days,
        total_completed=total_completed,
        setup_message=err_msg if data is None else None,
    )
