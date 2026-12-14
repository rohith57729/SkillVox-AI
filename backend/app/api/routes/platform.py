from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.firebase_admin import (
    AuthenticatedUser,
    get_firestore_client,
    list_user_records,
    save_user_record,
    upsert_user_profile,
    verify_firebase_token,
)
from app.models.platform_schemas import (
    ElsaPhoneticsRequest,
    ElsaPhoneticsResponse,
    ExamEvaluateRequest,
    ExamEvaluateResponse,
    LanguagePreferencesRequest,
    LanguageTutorRequest,
    LanguageTutorResponse,
    LearningPathResponse,
    PersonaConfig,
    PresentationEvaluateRequest,
    PresentationEvaluateResponse,
    RecordingUpdateRequest,
    RoleplayEvaluateRequest,
    RoleplayEvaluateResponse,
    RoleplayTurnRequest,
    RoleplayTurnResponse,
    SpeechAnalyticsRequest,
    SpeechAnalyticsResponse,
    StudySetCreateRequest,
)
from app.services.elsa_learning.coach import (
    analyze_phonetics_and_intonation,
    evaluate_exam_attempt,
    generate_daily_vocabulary,
    generate_exam_prompts,
)
from app.services.multilingual.languages import (
    get_language_capabilities,
    run_bilingual_tutor,
)
from app.services.roleplay.coach import (
    BUILT_IN_PERSONAS,
    build_personalized_learning_path,
    evaluate_presentation_speech,
    evaluate_roleplay_session,
    generate_roleplay_turn,
)
from app.services.speech_analytics.analytics import analyze_speech_detailed

router = APIRouter(prefix="/api/v1", tags=["platform-upgrade"])


# --- Multilingual System ---
@router.get("/languages/capabilities")
def list_language_capabilities() -> dict[str, Any]:
    return {"languages": get_language_capabilities()}


@router.put("/languages/preferences")
def save_language_preferences(
    payload: LanguagePreferencesRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return upsert_user_profile(user.uid, payload.model_dump())


@router.post("/languages/tutor", response_model=LanguageTutorResponse)
async def bilingual_tutor_endpoint(
    payload: LanguageTutorRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> LanguageTutorResponse:
    return await run_bilingual_tutor(
        native_language=payload.native_language,
        target_language=payload.target_language,
        mode=payload.mode,
        user_message=payload.user_message,
        history=payload.history,
    )


# --- Speech Analytics & Recording Library ---
@router.post("/analytics/speech", response_model=SpeechAnalyticsResponse)
def detailed_speech_analytics_endpoint(
    payload: SpeechAnalyticsRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> SpeechAnalyticsResponse:
    return analyze_speech_detailed(
        transcript=payload.transcript,
        duration_seconds=payload.duration_seconds,
        target_duration_seconds=payload.target_duration_seconds,
    )


@router.get("/recordings")
def list_recordings(
    search: str = Query(default=""),
    session_type: str = Query(default="all"),
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    items = list_user_records("practice_sessions", user.uid, limit=50)
    if session_type != "all":
        items = [i for i in items if i.get("type") == session_type]
    if search.strip():
        q = search.strip().lower()
        items = [
            i
            for i in items
            if q in str(i.get("question", "")).lower()
            or q in str(i.get("transcribedText", "")).lower()
            or q in str(i.get("title", "")).lower()
        ]
    return {"recordings": items}


@router.patch("/recordings/{session_id}")
def rename_recording(
    session_id: str,
    payload: RecordingUpdateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    db = get_firestore_client()
    ref = db.collection("practice_sessions").document(session_id)
    snap = ref.get()
    if not snap.exists or (snap.to_dict() or {}).get("userId") != user.uid:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recording not found.")
    ref.update({"title": payload.title, "question": payload.title})
    return {"sessionId": session_id, "title": payload.title}


@router.delete("/recordings/{session_id}")
def delete_recording(
    session_id: str,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, str]:
    db = get_firestore_client()
    ref = db.collection("practice_sessions").document(session_id)
    snap = ref.get()
    if not snap.exists or (snap.to_dict() or {}).get("userId") != user.uid:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recording not found.")
    ref.delete()
    return {"deleted": session_id}


# --- Yoodli Roleplay, Personas, Presentations & Coach ---
@router.get("/roleplay/personas")
def list_personas(user: AuthenticatedUser = Depends(verify_firebase_token)) -> dict[str, Any]:
    custom = list_user_records("custom_personas", user.uid, limit=20)
    return {
        "builtin": [p.model_dump() for p in BUILT_IN_PERSONAS],
        "custom": custom,
    }


@router.post("/roleplay/personas")
def create_custom_persona(
    payload: PersonaConfig,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    pid = save_user_record("custom_personas", user.uid, payload.model_dump(exclude={"id"}), id_field="id")
    return {**payload.model_dump(), "id": pid}


@router.post("/roleplay/turn", response_model=RoleplayTurnResponse)
async def roleplay_turn_endpoint(
    payload: RoleplayTurnRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> RoleplayTurnResponse:
    return await generate_roleplay_turn(
        scenario=payload.scenario,
        mode=payload.mode,
        target_language=payload.target_language,
        company_or_context=payload.company_or_context,
        persona=payload.persona,
        history=payload.history,
        user_message=payload.user_message,
    )


@router.post("/roleplay/evaluate", response_model=RoleplayEvaluateResponse)
async def roleplay_evaluate_endpoint(
    payload: RoleplayEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> RoleplayEvaluateResponse:
    return await evaluate_roleplay_session(
        uid=user.uid,
        scenario=payload.scenario,
        mode=payload.mode,
        persona_name=payload.persona_name,
        history=payload.history,
        save_session=payload.save_session,
    )


@router.post("/roleplay/presentation-evaluate", response_model=PresentationEvaluateResponse)
async def presentation_evaluate_endpoint(
    payload: PresentationEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> PresentationEvaluateResponse:
    return await evaluate_presentation_speech(
        uid=user.uid,
        title=payload.title,
        transcript=payload.transcript,
        duration_seconds=payload.duration_seconds,
        target_duration_seconds=payload.target_duration_seconds,
        presentation_type=payload.presentation_type,
        visual_notes=payload.visual_notes,
        save_session=payload.save_session,
    )


@router.get("/coach/learning-path", response_model=LearningPathResponse)
async def learning_path_endpoint(
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> LearningPathResponse:
    return await build_personalized_learning_path(user.uid)


# --- ELSA English Learning, Study Sets & Exams ---
@router.post("/elsa/phonetics", response_model=ElsaPhoneticsResponse)
async def elsa_phonetics_endpoint(
    payload: ElsaPhoneticsRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> ElsaPhoneticsResponse:
    return await analyze_phonetics_and_intonation(
        text=payload.text,
        accent=payload.accent,
        spoken_transcript=payload.spoken_transcript,
    )


@router.get("/elsa/vocabulary")
async def elsa_vocabulary_endpoint(
    topic: str = Query(default="workplace interviews and teamwork"),
    level: str = Query(default="intermediate"),
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return await generate_daily_vocabulary(topic=topic, level=level)


@router.get("/study-sets")
def list_study_sets(user: AuthenticatedUser = Depends(verify_firebase_token)) -> dict[str, Any]:
    return {"study_sets": list_user_records("study_sets", user.uid, limit=30)}


@router.post("/study-sets")
def create_study_set(
    payload: StudySetCreateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    set_id = save_user_record("study_sets", user.uid, payload.model_dump(), id_field="setId")
    return {"setId": set_id, **payload.model_dump()}


@router.delete("/study-sets/{set_id}")
def delete_study_set(
    set_id: str,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, str]:
    db = get_firestore_client()
    ref = db.collection("study_sets").document(set_id)
    snap = ref.get()
    if not snap.exists or (snap.to_dict() or {}).get("userId") != user.uid:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Study set not found.")
    ref.delete()
    return {"deleted": set_id}


@router.get("/elsa/exam-prompts")
async def elsa_exam_prompts_endpoint(
    exam: str = Query(default="IELTS"),
    task_type: str = Query(default="speaking"),
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return await generate_exam_prompts(exam=exam, task_type=task_type)


@router.post("/elsa/exam-evaluate", response_model=ExamEvaluateResponse)
async def elsa_exam_evaluate_endpoint(
    payload: ExamEvaluateRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> ExamEvaluateResponse:
    return await evaluate_exam_attempt(
        exam=payload.exam,
        task_type=payload.task_type,
        prompt=payload.prompt,
        response_text=payload.response_text,
        duration_seconds=payload.duration_seconds,
    )
