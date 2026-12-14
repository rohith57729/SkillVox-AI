from typing import Any

from app.core.firebase_admin import get_user_document
from app.models.lab_schemas import LabEvaluationResponse
from app.services.advanced_lab.lab_store import (
    rebuild_digital_twin_and_heatmap,
    save_lab_report,
)
from app.services.ai_client import generate_structured_json

DEBATE_TOPICS_BY_CATEGORY = {
    "Technology": [
        "AI coding assistants help students learn faster rather than weakening fundamentals.",
        "Open-source AI models should be strictly regulated before public release.",
    ],
    "Career & Economy": [
        "Remote-first work accelerates early-career growth better than in-office internships.",
        "Skills-based hiring should replace CGPA cutoffs in campus placements.",
    ],
    "Education": [
        "Project-based evaluations are more effective than timed written exams.",
        "Mandatory soft-skills training should carry equal credit to core technical subjects.",
    ],
    "Ethics & Society": [
        "Automated hiring screening creates more efficiency than fairness risks.",
        "Social media algorithms should require transparent chronological options by law.",
    ],
}

MEETING_PARTICIPANTS = [
    {"name": "Ananya", "role": "Engineering Manager", "focus": "delivery timelines & blockers"},
    {"name": "Siddharth", "role": "Senior Teammate", "focus": "technical trade-offs & edge cases"},
    {"name": "Elena", "role": "Client Lead", "focus": "business impact & user expectations"},
]


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


def _twin_context_line(uid: str) -> str:
    twin = get_user_document("digital_twins", uid)
    if not twin:
        return ""
    directive = twin.get("personalized_coach_directive") or ""
    weaknesses = twin.get("weaknesses") or []
    return f"Learner Digital Twin coaching context — weaknesses: {weaknesses}; focus: {directive}\n"


async def _run_turn(system_prompt: str, user_prompt: str) -> dict[str, Any]:
    provider, data, err = await generate_structured_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        temperature=0.45,
    )
    if data is None:
        return {"ai_configured": provider is not None, "provider": provider, "setup_message": err}
    return {"ai_configured": True, "provider": provider, **data}


async def _evaluate_transcript_and_save(
    uid: str,
    module: str,
    score_keys: list[str],
    system_prompt: str,
    user_prompt: str,
    extra_meta: dict[str, Any],
) -> LabEvaluationResponse:
    provider, data, err = await generate_structured_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
    )
    if data is None:
        return LabEvaluationResponse(
            ai_configured=provider is not None,
            provider=provider,
            module=module,
            setup_message=err,
        )

    raw_scores = data.get("scores") or {}
    scores = {k: _clamp(raw_scores.get(k)) for k in score_keys}
    overall = round(sum(scores.values()) / max(1, len(scores)), 2)

    strengths = [str(s) for s in (data.get("strengths") or [])]
    weaknesses = [str(w) for w in (data.get("weaknesses") or [])]
    suggestions = [str(s) for s in (data.get("suggestions") or [])]
    suggested_answers = [str(a) for a in (data.get("suggested_answers") or [])]
    summary = str(data.get("summary") or "")

    report_id = save_lab_report(
        uid,
        module,
        {
            **extra_meta,
            "overallScore": overall,
            "scores": scores,
            "strengths": strengths,
            "weaknesses": weaknesses,
            "suggestions": suggestions,
            "suggestedAnswers": suggested_answers,
            "summary": summary,
        },
    )

    try:
        await rebuild_digital_twin_and_heatmap(uid, use_ai=False)
    except Exception:
        pass

    return LabEvaluationResponse(
        ai_configured=True,
        provider=provider,
        module=module,
        overall_score=overall,
        scores=scores,
        strengths=strengths,
        weaknesses=weaknesses,
        suggestions=suggestions,
        suggested_answers=suggested_answers,
        summary=summary,
        report_id=report_id,
    )


# --- 1. AI Debate Arena ---
async def debate_turn(
    uid: str,
    topic: str,
    user_stance: str,
    history: list[dict[str, str]],
    user_argument: str,
) -> dict[str, Any]:
    ai_stance = "against" if user_stance == "for" else "for"
    hist_txt = "\n".join(f"{h.get('speaker')}: {h.get('message')}" for h in history[-8:])
    sys_prompt = (
        f"You are an eloquent debate opponent arguing strictly '{ai_stance}' the topic. "
        "Respond directly to the user's argument with a logical counter-point and ask 1 sharp follow-up question. "
        'Return JSON: {"ai_rebuttal": "string", "follow_up_question": "string", "ai_stance": "' + ai_stance + '"}'
    )
    user_prompt = (
        f"{_twin_context_line(uid)}"
        f"Topic: {topic}\nUser stance: {user_stance}\nHistory:\n{hist_txt}\n\nUser argument:\n{user_argument}"
    )
    return await _run_turn(sys_prompt, user_prompt)


async def evaluate_debate(
    uid: str,
    topic: str,
    user_stance: str,
    history: list[dict[str, str]],
) -> LabEvaluationResponse:
    transcript = "\n".join(f"{h.get('speaker')}: {h.get('message')}" for h in history)
    keys = ["logic", "vocabulary", "clarity", "grammar", "confidence", "rebuttal_quality"]
    sys_prompt = (
        "Evaluate the user's debate performance. Return strictly valid JSON:\n"
        '{"scores": {"logic": 0-100, "vocabulary": 0-100, "clarity": 0-100, "grammar": 0-100, "confidence": 0-100, "rebuttal_quality": 0-100}, '
        '"strengths": ["string"], "weaknesses": ["string"], "suggestions": ["string"], "suggested_answers": ["string"], "summary": "string"}'
    )
    return await _evaluate_transcript_and_save(
        uid=uid,
        module="debate",
        score_keys=keys,
        system_prompt=sys_prompt,
        user_prompt=f"Topic: {topic} (User argued {user_stance})\n\nTranscript:\n{transcript}",
        extra_meta={"title": topic, "userStance": user_stance},
    )


# --- 4. AI Viva & Academic Presentation Examiner ---
async def viva_turn(
    uid: str,
    project_title: str,
    subject: str,
    history: list[dict[str, str]],
    user_answer: str,
) -> dict[str, Any]:
    hist_txt = "\n".join(f"{h.get('speaker')}: {h.get('message')}" for h in history[-8:])
    if not history:
        sys_prompt = (
            "You are a fair, thorough college viva examiner. Ask the opening viva question on the student's project and subject. "
            'Return JSON: {"examiner_comment": "string", "next_question": "string"}'
        )
        user_prompt = f"{_twin_context_line(uid)}Project Title: {project_title}\nSubject: {subject}"
    else:
        sys_prompt = (
            "You are a college viva examiner. Briefly acknowledge the student's previous answer, point out any quick gap if needed, "
            "and ask 1 deeper follow-up question testing architecture, concepts, or edge cases. "
            'Return JSON: {"examiner_comment": "string", "next_question": "string"}'
        )
        user_prompt = (
            f"{_twin_context_line(uid)}Project: {project_title} ({subject})\nHistory:\n{hist_txt}\n\n"
            f"Latest Student Answer:\n{user_answer}"
        )
    return await _run_turn(sys_prompt, user_prompt)


async def evaluate_viva(
    uid: str,
    project_title: str,
    subject: str,
    history: list[dict[str, str]],
) -> LabEvaluationResponse:
    transcript = "\n".join(f"{h.get('speaker')}: {h.get('message')}" for h in history)
    keys = ["technical_explanation", "clarity", "confidence", "grammar", "completeness"]
    sys_prompt = (
        "Evaluate the student's academic viva performance. Return strictly valid JSON:\n"
        '{"scores": {"technical_explanation": 0-100, "clarity": 0-100, "confidence": 0-100, "grammar": 0-100, "completeness": 0-100}, '
        '"strengths": ["string"], "weaknesses": ["string"], "suggestions": ["string"], '
        '"suggested_answers": ["string (strong sample viva answer)"], "summary": "string"}'
    )
    return await _evaluate_transcript_and_save(
        uid=uid,
        module="viva",
        score_keys=keys,
        system_prompt=sys_prompt,
        user_prompt=f"Project: {project_title} | Subject: {subject}\n\nViva Transcript:\n{transcript}",
        extra_meta={"title": f"Viva: {project_title}", "subject": subject},
    )


# --- 6. AI Salary Negotiation Simulator ---
async def salary_turn(
    uid: str,
    role: str,
    offered_salary: str,
    target_salary: str,
    history: list[dict[str, str]],
    user_message: str,
) -> dict[str, Any]:
    hist_txt = "\n".join(f"{h.get('speaker')}: {h.get('message')}" for h in history[-8:])
    sys_prompt = (
        "You are an HR recruiter / hiring manager in a realistic salary negotiation. "
        "Respond realistically to the candidate's counteroffer, benefits request, or reasoning (firm yet open to strong value arguments). "
        'Return JSON: {"recruiter_reply": "string", "negotiation_hint": "string"}'
    )
    user_prompt = (
        f"{_twin_context_line(uid)}Role: {role}\nInitial Offer: {offered_salary}\nCandidate Target: {target_salary}\n"
        f"History:\n{hist_txt}\n\nCandidate Message:\n{user_message}"
    )
    return await _run_turn(sys_prompt, user_prompt)


async def evaluate_salary(
    uid: str,
    role: str,
    offered_salary: str,
    target_salary: str,
    history: list[dict[str, str]],
) -> LabEvaluationResponse:
    transcript = "\n".join(f"{h.get('speaker')}: {h.get('message')}" for h in history)
    keys = ["professionalism", "clarity", "confidence", "reasoning", "politeness", "negotiation_skill"]
    sys_prompt = (
        "Evaluate the candidate's salary negotiation transcript. Return strictly valid JSON:\n"
        '{"scores": {"professionalism": 0-100, "clarity": 0-100, "confidence": 0-100, "reasoning": 0-100, "politeness": 0-100, "negotiation_skill": 0-100}, '
        '"strengths": ["string"], "weaknesses": ["string"], "suggestions": ["string"], '
        '"suggested_answers": ["string (stronger counteroffer phrasing)"], "summary": "string"}'
    )
    return await _evaluate_transcript_and_save(
        uid=uid,
        module="salary_negotiation",
        score_keys=keys,
        system_prompt=sys_prompt,
        user_prompt=f"Role: {role} | Offer: {offered_salary} -> Target: {target_salary}\n\nTranscript:\n{transcript}",
        extra_meta={"title": f"Salary Negotiation ({role})"},
    )


# --- 7. Virtual Workplace Meeting Simulator ---
async def start_meeting(scenario: str) -> dict[str, Any]:
    sys_prompt = (
        "Start a realistic workplace meeting with 3 AI participants (Ananya - Manager, Siddharth - Senior Teammate, Elena - Client Lead). "
        "Generate 2 short opening turns inviting the user to share their update or idea. "
        'Return JSON: {"turns": [{"speaker": "Ananya", "role": "Engineering Manager", "message": "string"}]}'
    )
    res = await _run_turn(sys_prompt, f"Scenario: {scenario}\nParticipants: {MEETING_PARTICIPANTS}")
    res["participants"] = MEETING_PARTICIPANTS
    res["scenario"] = scenario
    return res


async def meeting_turn(
    uid: str,
    scenario: str,
    participants: list[dict[str, str]],
    history: list[dict[str, str]],
    user_message: str,
) -> dict[str, Any]:
    hist_txt = "\n".join(f"{h.get('speaker')}: {h.get('message')}" for h in history[-8:])
    sys_prompt = (
        "Simulate 2 natural follow-up turns from workplace meeting colleagues reacting to the user's update, asking a clarifying question or giving constructive feedback. "
        'Return JSON: {"new_turns": [{"speaker": "string", "role": "string", "message": "string"}]}'
    )
    user_prompt = (
        f"{_twin_context_line(uid)}Scenario: {scenario}\nParticipants: {participants}\n"
        f"History:\n{hist_txt}\n\nUser Update/Comment:\n{user_message}"
    )
    return await _run_turn(sys_prompt, user_prompt)


async def evaluate_meeting(
    uid: str,
    scenario: str,
    history: list[dict[str, str]],
) -> LabEvaluationResponse:
    transcript = "\n".join(f"{h.get('speaker')}: {h.get('message')}" for h in history)
    keys = ["participation", "clarity", "listening", "professionalism", "turn_taking", "teamwork"]
    sys_prompt = (
        "Evaluate the user's workplace meeting communication. Return strictly valid JSON:\n"
        '{"scores": {"participation": 0-100, "clarity": 0-100, "listening": 0-100, "professionalism": 0-100, "turn_taking": 0-100, "teamwork": 0-100}, '
        '"strengths": ["string"], "weaknesses": ["string"], "suggestions": ["string"], "suggested_answers": ["string"], "summary": "string"}'
    )
    return await _evaluate_transcript_and_save(
        uid=uid,
        module="workplace_meeting",
        score_keys=keys,
        system_prompt=sys_prompt,
        user_prompt=f"Meeting Scenario: {scenario}\n\nTranscript:\n{transcript}",
        extra_meta={"title": f"Meeting: {scenario}"},
    )
