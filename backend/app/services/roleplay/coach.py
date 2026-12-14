from typing import Any

from app.core.firebase_admin import (
    get_user_document,
    get_user_progress,
    list_user_records,
    save_user_record,
    set_user_document,
)
from app.models.platform_schemas import (
    LearningPathResponse,
    PersonaConfig,
    PresentationEvaluateResponse,
    RoleplayEvaluateResponse,
    RoleplayTurnResponse,
)
from app.services.ai_client import generate_structured_json
from app.services.speech_analytics.analytics import analyze_speech_detailed

BUILT_IN_PERSONAS: list[PersonaConfig] = [
    PersonaConfig(
        id="hr-interviewer",
        name="Priya Sharma",
        role="HR Interviewer",
        personality="Warm, structured, attentive to teamwork and values",
        communication_style="supportive yet probing",
        difficulty="beginner",
        speaking_behavior="asks behavioral follow-ups using STAR cues",
    ),
    PersonaConfig(
        id="strict-interviewer",
        name="Vikram Mehta",
        role="Strict Engineering Lead",
        personality="Direct, analytical, challenges vague statements",
        communication_style="concise and skeptical",
        difficulty="advanced",
        speaking_behavior="presses for concrete metrics and trade-offs",
    ),
    PersonaConfig(
        id="friendly-interviewer",
        name="Sarah Jenkins",
        role="Friendly Recruiter",
        personality="Encouraging, conversational, curious about projects",
        communication_style="relaxed and conversational",
        difficulty="beginner",
        speaking_behavior="builds rapport and asks clarifying questions",
    ),
    PersonaConfig(
        id="college-professor",
        name="Dr. Anand Rao",
        role="College Professor",
        personality="Academic, detail-oriented, values conceptual clarity",
        communication_style="formal and Socratic",
        difficulty="intermediate",
        speaking_behavior="asks why and how behind every claim",
    ),
    PersonaConfig(
        id="manager",
        name="Rohan Kapoor",
        role="Project Manager",
        personality="Outcome-focused, busy, expects crisp updates",
        communication_style="executive summary style",
        difficulty="intermediate",
        speaking_behavior="interrupts rambling and asks for timeline/risks",
    ),
    PersonaConfig(
        id="customer",
        name="Neha Verma",
        role="Frustrated Customer",
        personality="Impatient about a service delay, seeks empathy & resolution",
        communication_style="assertive and emotionally charged",
        difficulty="advanced",
        speaking_behavior="raises objections until offered a clear solution",
    ),
    PersonaConfig(
        id="business-client",
        name="Daniel Brooks",
        role="Enterprise Business Client",
        personality="ROI-focused, negotiates pricing and scope",
        communication_style="diplomatic and firm",
        difficulty="advanced",
        speaking_behavior="questions value proposition and budget",
    ),
]

ROLEPLAY_TURN_PROMPT = """You are playing a live conversational roleplay character for communication training.
Stay 100% in character according to the persona configuration, scenario, and mode.
Remember the conversation history and avoid repeating fixed questions.
If mode is 'challenging', politely disagree, raise realistic objections, or test composure under pressure.
Respond in the requested target_language.
Return strictly valid JSON:
{
  "ai_reply": "string (natural in-character response, 2-4 sentences)",
  "follow_up_question": "string (dynamic follow-up question building on the user's answer)",
  "inline_grammar_tip": "string or null (brief helpful phrasing tip if the user made a noticeable mistake)"
}"""

ROLEPLAY_EVAL_PROMPT = """Evaluate the learner's performance across this roleplay or challenging conversation transcript.
Return strictly valid JSON:
{
  "scores": {
    "clarity": number (0-100),
    "professionalism": number (0-100),
    "adaptability": number (0-100),
    "relevance": number (0-100)
  },
  "strengths": ["string"],
  "improvements": ["string"],
  "pressure_handling_notes": "string",
  "summary": "string"
}"""

PRESENTATION_EVAL_PROMPT = """You are an executive public speaking and presentation coach.
Evaluate the speaker's transcript, analytics, and target duration adherence.
Return strictly valid JSON:
{
  "scores": {
    "structure": number (0-100),
    "clarity": number (0-100),
    "engagement": number (0-100),
    "conciseness": number (0-100)
  },
  "structure_feedback": ["string"],
  "audience_questions": ["string", "string", "string"],
  "engagement_tips": ["string"]
}
Generate 3 realistic audience Q&A questions directly tied to the speech content."""


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def generate_roleplay_turn(
    scenario: str,
    mode: str,
    target_language: str,
    company_or_context: str | None,
    persona: PersonaConfig,
    history: list[dict[str, str]],
    user_message: str,
) -> RoleplayTurnResponse:
    """Generate an in-character AI response with dynamic follow-up question."""
    hist_text = "\n".join(
        f"{m.get('speaker', m.get('role', 'user'))}: {m.get('message', m.get('content', ''))}"
        for m in history[-10:]
    )
    user_prompt = (
        f"Mode: {mode}\n"
        f"Scenario: {scenario}\n"
        f"Target language: {target_language}\n"
        f"Company/Context: {company_or_context or 'General'}\n"
        f"Persona: {persona.model_dump()}\n"
        f"Conversation history:\n{hist_text or 'Opening turn'}\n\n"
        f"User latest message:\n{user_message}"
    )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=ROLEPLAY_TURN_PROMPT,
        user_prompt=user_prompt,
        temperature=0.45,
    )

    if data is None:
        return RoleplayTurnResponse(
            ai_configured=provider is not None,
            provider=provider,
            setup_message=err_msg,
        )

    return RoleplayTurnResponse(
        ai_configured=True,
        provider=provider,
        ai_reply=str(data.get("ai_reply") or ""),
        follow_up_question=data.get("follow_up_question"),
        inline_grammar_tip=data.get("inline_grammar_tip"),
    )


async def evaluate_roleplay_session(
    uid: str,
    scenario: str,
    mode: str,
    persona_name: str,
    history: list[dict[str, str]],
    save_session: bool = True,
) -> RoleplayEvaluateResponse:
    """Evaluate a completed roleplay or challenging conversation session."""
    transcript = "\n".join(
        f"{m.get('speaker', m.get('role', 'speaker'))}: {m.get('message', m.get('content', ''))}"
        for m in history
    )
    provider, data, err_msg = await generate_structured_json(
        system_prompt=ROLEPLAY_EVAL_PROMPT,
        user_prompt=f"Mode: {mode}\nScenario: {scenario}\nPartner: {persona_name}\n\nTranscript:\n{transcript}",
    )

    if data is None:
        return RoleplayEvaluateResponse(
            ai_configured=provider is not None,
            provider=provider,
            setup_message=err_msg,
        )

    raw_scores = data.get("scores") or {}
    scores = {
        "clarity": _clamp(raw_scores.get("clarity")),
        "professionalism": _clamp(raw_scores.get("professionalism")),
        "adaptability": _clamp(raw_scores.get("adaptability")),
        "relevance": _clamp(raw_scores.get("relevance")),
    }
    scores["overall"] = round(sum(scores.values()) / 4.0, 2)

    strengths = [str(s) for s in (data.get("strengths") or [])]
    improvements = [str(i) for i in (data.get("improvements") or [])]
    pressure_notes = data.get("pressure_handling_notes")
    summary = str(data.get("summary") or "")

    session_id: str | None = None
    if save_session:
        session_id = save_user_record(
            "roleplay_sessions",
            uid,
            {
                "mode": mode,
                "scenario": scenario,
                "personaName": persona_name,
                "scores": scores,
                "strengths": strengths,
                "improvements": improvements,
                "summary": summary,
            },
            id_field="sessionId",
        )

    return RoleplayEvaluateResponse(
        ai_configured=True,
        provider=provider,
        scores=scores,
        strengths=strengths,
        improvements=improvements,
        pressure_handling_notes=pressure_notes,
        summary=summary,
        session_id=session_id,
    )


async def evaluate_presentation_speech(
    uid: str,
    title: str,
    transcript: str,
    duration_seconds: float,
    target_duration_seconds: float,
    presentation_type: str,
    visual_notes: str | None,
    save_session: bool = True,
) -> PresentationEvaluateResponse:
    """Evaluate public speaking / presentation / pitch with analytics & AI audience Q&A."""
    analytics = analyze_speech_detailed(
        transcript=transcript,
        duration_seconds=duration_seconds,
        target_duration_seconds=target_duration_seconds,
    )
    delta = round(duration_seconds - target_duration_seconds, 1)
    met = abs(delta) <= max(15.0, target_duration_seconds * 0.15)

    user_prompt = (
        f"Title: {title}\n"
        f"Type: {presentation_type}\n"
        f"Duration: {duration_seconds}s vs Target: {target_duration_seconds}s\n"
        f"WPM: {analytics.words_per_minute}, Fillers: {analytics.filler_word_count}, Hedging: {analytics.hedging_count}\n"
        f"Optional visual presence notes (if user enabled camera): {visual_notes or 'Not provided'}\n"
        f"Transcript:\n{transcript}"
    )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=PRESENTATION_EVAL_PROMPT,
        user_prompt=user_prompt,
    )

    if data is None:
        return PresentationEvaluateResponse(
            ai_configured=provider is not None,
            provider=provider,
            analytics=analytics,
            target_duration_met=met,
            duration_delta_seconds=delta,
            setup_message=err_msg,
        )

    raw_scores = data.get("scores") or {}
    scores = {
        "structure": _clamp(raw_scores.get("structure")),
        "clarity": _clamp(raw_scores.get("clarity")),
        "engagement": _clamp(raw_scores.get("engagement")),
        "conciseness": _clamp(raw_scores.get("conciseness")),
    }
    scores["overall"] = round(sum(scores.values()) / 4.0, 2)

    session_id: str | None = None
    if save_session:
        session_id = save_user_record(
            "practice_sessions",
            uid,
            {
                "type": "communication",
                "subtype": presentation_type,
                "question": title,
                "transcribedText": transcript,
                "durationSeconds": duration_seconds,
                "speakingMetrics": analytics.model_dump(),
                "scores": {
                    "grammar": scores["clarity"],
                    "vocabulary": scores["conciseness"],
                    "fluency": analytics.clarity_estimate,
                    "clarity": scores["clarity"],
                    "relevance": scores["structure"],
                    "overall": scores["overall"],
                },
                "feedback": {
                    "structureFeedback": data.get("structure_feedback") or [],
                    "audienceQuestions": data.get("audience_questions") or [],
                    "engagementTips": data.get("engagement_tips") or [],
                },
            },
            id_field="sessionId",
        )

    return PresentationEvaluateResponse(
        ai_configured=True,
        provider=provider,
        analytics=analytics,
        target_duration_met=met,
        duration_delta_seconds=delta,
        scores=scores,
        structure_feedback=[str(s) for s in (data.get("structure_feedback") or [])],
        audience_questions=[str(q) for q in (data.get("audience_questions") or [])],
        engagement_tips=[str(t) for t in (data.get("engagement_tips") or [])],
        session_id=session_id,
    )


async def build_personalized_learning_path(uid: str) -> LearningPathResponse:
    """Create adaptive learning plan & weekly coach summary from user progress & weaknesses."""
    progress = get_user_progress(uid) or {}
    weakness = get_user_document("weakness_reports", uid) or {}
    sessions = list_user_records("practice_sessions", uid, limit=15)

    overall = float(progress.get("overallScore") or 0.0)
    level = "beginner" if overall < 60 else ("intermediate" if overall < 82 else "advanced")
    weak_areas = [str(w) for w in (weakness.get("weaknesses") or [])]

    lessons = [
        {
            "id": "lesson-fluency",
            "title": "Eliminate Filler Words & Improve Pacing",
            "module_route": "/practice",
            "difficulty": level,
            "reason": "Builds crisp conversational pacing (120-155 WPM).",
        },
        {
            "id": "lesson-phonetics",
            "title": "Phoneme, Syllable & Word Stress Mastery",
            "module_route": "/intonation",
            "difficulty": level,
            "reason": "Targets clear articulation and natural word stress.",
        },
        {
            "id": "lesson-star",
            "title": "Structured STAR Interview Storytelling",
            "module_route": "/star-analyzer",
            "difficulty": level,
            "reason": "Turns unorganized answers into measurable impact stories.",
        },
        {
            "id": "lesson-roleplay",
            "title": "Interactive Roleplay & Follow-Up Confidence",
            "module_route": "/roleplay",
            "difficulty": level,
            "reason": "Trains real-time adaptability under dynamic questions.",
        },
    ]

    next_route = "/practice"
    next_title = "AI Speaking Practice"
    if weakness.get("recommended_exercises"):
        first = weakness["recommended_exercises"][0]
        next_route = str(first.get("module_route") or "/practice")
        next_title = str(first.get("title") or "Recommended Practice")

    weekly_summary = (
        f"You have completed {len(sessions)} recent session(s) with an overall average of {round(overall, 1)}%. "
        f"Your current adaptive level is {level}."
    )

    provider, ai_data, err_msg = await generate_structured_json(
        system_prompt=(
            "You are SkillVox AI's personal communication coach. Return strictly valid JSON: "
            '{"weekly_summary": "string", "recommended_next_title": "string"}'
        ),
        user_prompt=f"Level: {level}, Overall: {overall}, Sessions: {len(sessions)}, Weaknesses: {weak_areas}",
    )

    if ai_data is not None:
        weekly_summary = str(ai_data.get("weekly_summary") or weekly_summary)
        next_title = str(ai_data.get("recommended_next_title") or next_title)

    plan = LearningPathResponse(
        ai_configured=ai_data is not None,
        provider=provider,
        current_level=level,
        weak_areas=weak_areas,
        recommended_next_route=next_route,
        recommended_next_title=next_title,
        weekly_summary=weekly_summary,
        lessons=lessons,
        setup_message=err_msg if ai_data is None else None,
    )
    set_user_document("learning_paths", uid, plan.model_dump())
    return plan
