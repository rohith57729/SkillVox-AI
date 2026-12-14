from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.firebase_admin import AuthenticatedUser, verify_firebase_token
from app.models.lab_schemas import (
    DebateEvaluateRequest,
    DebateStartRequest,
    DebateTurnRequest,
    DigitalTwinResponse,
    ImpromptuEvaluateRequest,
    LabEvaluationResponse,
    ListeningEvaluateRequest,
    ListeningGenerateRequest,
    MeetingEvaluateRequest,
    MeetingStartRequest,
    MeetingTurnRequest,
    SalaryEvaluateRequest,
    SalaryTurnRequest,
    VivaEvaluateRequest,
    VivaTurnRequest,
)
from app.services.advanced_lab.drills import (
    evaluate_impromptu_60s,
    evaluate_listening_exercise,
    generate_listening_exercise,
    get_impromptu_topic,
)
from app.services.advanced_lab.lab_store import (
    delete_lab_report,
    get_saved_digital_twin,
    list_lab_reports,
    rebuild_digital_twin_and_heatmap,
)
from app.services.advanced_lab.simulators import (
    DEBATE_TOPICS_BY_CATEGORY,
    debate_turn,
    evaluate_debate,
    evaluate_meeting,
    evaluate_salary,
    evaluate_viva,
    meeting_turn,
    salary_turn,
    start_meeting,
    viva_turn,
)

router = APIRouter(prefix="/api/v1/lab", tags=["advanced-communication-lab"])


# --- 1. AI Debate Arena ---
@router.get("/debate/topics")
def list_debate_topics() -> dict[str, Any]:
    return {"categories": DEBATE_TOPICS_BY_CATEGORY}


@router.post("/debate/start")
async def start_debate_endpoint(
    payload: DebateStartRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    topics = DEBATE_TOPICS_BY_CATEGORY.get(payload.category) or list(DEBATE_TOPICS_BY_CATEGORY.values())[0]
    topic = (payload.topic or "").strip() or topics[0]
    res = await debate_turn(
        uid=user.uid,
        topic=topic,
        user_stance=payload.user_stance,
        history=[],
        user_argument="Please give your opening statement on this debate topic.",
    )
    return {"topic": topic, "user_stance": payload.user_stance, **res}


@router.post("/debate/turn")
async def debate_turn_endpoint(
    payload: DebateTurnRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return await debate_turn(
        uid=user.uid,
        topic=payload.topic,
        user_stance=payload.user_stance,
        history=payload.history,
        user_argument=payload.user_argument,
    )


@router.post("/debate/evaluate", response_model=LabEvaluationResponse)
async def debate_evaluate_endpoint(
    payload: DebateEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> LabEvaluationResponse:
    return await evaluate_debate(
        uid=user.uid,
        topic=payload.topic,
        user_stance=payload.user_stance,
        history=payload.history,
    )


# --- 2. 60-Second Impromptu Speaking Challenge ---
@router.get("/impromptu/topic")
async def impromptu_topic_endpoint(
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return await get_impromptu_topic()


@router.post("/impromptu/evaluate", response_model=LabEvaluationResponse)
async def impromptu_evaluate_endpoint(
    payload: ImpromptuEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> LabEvaluationResponse:
    return await evaluate_impromptu_60s(
        uid=user.uid,
        topic=payload.topic,
        transcript=payload.transcript,
        duration_seconds=payload.duration_seconds,
    )


# --- 3. Active Listening Trainer ---
@router.post("/listening/generate")
async def listening_generate_endpoint(
    payload: ListeningGenerateRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return await generate_listening_exercise(payload.difficulty, payload.context)


@router.post("/listening/evaluate", response_model=LabEvaluationResponse)
async def listening_evaluate_endpoint(
    payload: ListeningEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> LabEvaluationResponse:
    return await evaluate_listening_exercise(
        uid=user.uid,
        difficulty=payload.difficulty,
        passage=payload.passage,
        mcq_answers=payload.mcq_answers,
        spoken_question=payload.spoken_question,
        spoken_user_answer=payload.spoken_user_answer,
    )


# --- 4. AI Viva & Academic Examiner ---
@router.post("/viva/turn")
async def viva_turn_endpoint(
    payload: VivaTurnRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return await viva_turn(
        uid=user.uid,
        project_title=payload.project_title,
        subject=payload.subject,
        history=payload.history,
        user_answer=payload.user_answer,
    )


@router.post("/viva/evaluate", response_model=LabEvaluationResponse)
async def viva_evaluate_endpoint(
    payload: VivaEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> LabEvaluationResponse:
    return await evaluate_viva(
        uid=user.uid,
        project_title=payload.project_title,
        subject=payload.subject,
        history=payload.history,
    )


# --- 5. Personal Communication Digital Twin & 8. Communication Weakness Heatmap ---
@router.get("/digital-twin", response_model=DigitalTwinResponse)
async def digital_twin_endpoint(
    refresh: bool = Query(default=False),
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> DigitalTwinResponse:
    if not refresh:
        saved = get_saved_digital_twin(user.uid)
        if saved is not None:
            return saved
    return await rebuild_digital_twin_and_heatmap(user.uid, use_ai=True)


# --- 6. AI Salary Negotiation Simulator ---
@router.post("/salary/turn")
async def salary_turn_endpoint(
    payload: SalaryTurnRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return await salary_turn(
        uid=user.uid,
        role=payload.role,
        offered_salary=payload.offered_salary,
        target_salary=payload.target_salary,
        history=payload.history,
        user_message=payload.user_message,
    )


@router.post("/salary/evaluate", response_model=LabEvaluationResponse)
async def salary_evaluate_endpoint(
    payload: SalaryEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> LabEvaluationResponse:
    return await evaluate_salary(
        uid=user.uid,
        role=payload.role,
        offered_salary=payload.offered_salary,
        target_salary=payload.target_salary,
        history=payload.history,
    )


# --- 7. Virtual Workplace Meeting Simulator ---
@router.post("/meeting/start")
async def meeting_start_endpoint(
    payload: MeetingStartRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return await start_meeting(payload.scenario)


@router.post("/meeting/turn")
async def meeting_turn_endpoint(
    payload: MeetingTurnRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return await meeting_turn(
        uid=user.uid,
        scenario=payload.scenario,
        participants=payload.participants,
        history=payload.history,
        user_message=payload.user_message,
    )


@router.post("/meeting/evaluate", response_model=LabEvaluationResponse)
async def meeting_evaluate_endpoint(
    payload: MeetingEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> LabEvaluationResponse:
    return await evaluate_meeting(
        uid=user.uid,
        scenario=payload.scenario,
        history=payload.history,
    )


# --- Lab Reports History & Deletion ---
@router.get("/reports")
def list_lab_reports_endpoint(
    module: str = Query(default="all"),
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return {"reports": list_lab_reports(user.uid, module=module)}


@router.delete("/reports/{report_id}")
def delete_lab_report_endpoint(
    report_id: str,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, str]:
    if not delete_lab_report(user.uid, report_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lab report not found.")
    return {"deleted": report_id}
