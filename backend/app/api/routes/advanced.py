from typing import Any
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile

from app.core.firebase_admin import AuthenticatedUser, verify_firebase_token
from app.models.advanced_schemas import (
    ComparisonResponse,
    CompleteChallengeRequest,
    CompleteChallengeResponse,
    DailyChallengesResponse,
    GDEvaluateRequest,
    GDEvaluateResponse,
    GDRespondRequest,
    GDRespondResponse,
    GDStartRequest,
    GDStartResponse,
    RegionalPracticeEvaluateResponse,
    RegionalTranslateRequest,
    RegionalTranslateResponse,
    ResumeEvaluateRequest,
    ResumeEvaluateResponse,
    ResumePrepareResponse,
    StarAnalysisRequest,
    StarAnalysisResponse,
    WeaknessReportResponse,
)
from app.services.comparison.comparator import compare_sessions
from app.services.daily_challenges.challenger import (
    complete_daily_challenge,
    get_daily_challenges,
)
from app.services.group_discussion.simulator import (
    DEFAULT_TOPICS,
    continue_group_discussion,
    evaluate_group_discussion,
    list_group_discussions,
    start_group_discussion,
)
from app.services.regional_coach.coach import (
    evaluate_regional_spoken_practice,
    list_regional_history,
    translate_regional_to_english,
)
from app.services.resume_interview.simulator import (
    evaluate_resume_interview,
    list_resume_interviews,
    prepare_resume_interview,
)
from app.services.star_analyzer.analyzer import (
    analyze_star_structure,
    list_star_analyses,
)
from app.services.weakness_detector.detector import (
    build_and_save_weakness_report,
    get_saved_weakness_report,
)

router = APIRouter(prefix="/api/v1", tags=["advanced-modules"])


# --- Module 1: AI Communication Weakness Detector ---
@router.get("/weakness/me", response_model=WeaknessReportResponse)
async def get_my_weakness_report(
    refresh: bool = Query(default=False),
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> WeaknessReportResponse:
    if not refresh:
        saved = get_saved_weakness_report(user.uid)
        if saved is not None:
            return saved
    return await build_and_save_weakness_report(user.uid)


@router.post("/weakness/analyze", response_model=WeaknessReportResponse)
async def analyze_my_weaknesses(
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> WeaknessReportResponse:
    return await build_and_save_weakness_report(user.uid)


# --- Module 2: Resume & Job Description Interview Simulator ---
@router.post("/resume-interview/prepare", response_model=ResumePrepareResponse)
async def prepare_resume_interview_endpoint(
    job_description: str = Form(..., min_length=10, max_length=15000),
    resume: UploadFile = File(...),
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> ResumePrepareResponse:
    file_bytes = await resume.read()
    return await prepare_resume_interview(
        resume_bytes=file_bytes,
        filename=resume.filename or "resume.pdf",
        job_description=job_description,
    )


@router.post("/resume-interview/evaluate", response_model=ResumeEvaluateResponse)
async def evaluate_resume_interview_endpoint(
    payload: ResumeEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> ResumeEvaluateResponse:
    return await evaluate_resume_interview(
        uid=user.uid,
        job_description=payload.job_description,
        resume_skills=payload.resume_skills,
        answers=payload.answers,
        save_session=payload.save_session,
    )


@router.get("/resume-interview/history")
def list_resume_interview_history(
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return {"items": list_resume_interviews(user.uid)}


# --- Module 3: AI Group Discussion Simulator ---
@router.get("/group-discussion/topics")
def get_gd_topics() -> dict[str, list[str]]:
    return {"topics": DEFAULT_TOPICS}


@router.post("/group-discussion/start", response_model=GDStartResponse)
async def start_gd_endpoint(
    payload: GDStartRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> GDStartResponse:
    return await start_group_discussion(
        topic=payload.topic,
        user_stance=payload.user_stance,
    )


@router.post("/group-discussion/respond", response_model=GDRespondResponse)
async def respond_gd_endpoint(
    payload: GDRespondRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> GDRespondResponse:
    return await continue_group_discussion(
        topic=payload.topic,
        participants=payload.participants,
        history=payload.history,
        user_message=payload.user_message,
    )


@router.post("/group-discussion/evaluate", response_model=GDEvaluateResponse)
async def evaluate_gd_endpoint(
    payload: GDEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> GDEvaluateResponse:
    return await evaluate_group_discussion(
        uid=user.uid,
        topic=payload.topic,
        history=payload.history,
        save_session=payload.save_session,
    )


@router.get("/group-discussion/history")
def list_gd_history(
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return {"items": list_group_discussions(user.uid)}


# --- Module 4: Before-and-After Communication Comparison ---
@router.get("/comparison/me", response_model=ComparisonResponse)
def get_comparison_endpoint(
    previous_session_id: str | None = Query(default=None),
    latest_session_id: str | None = Query(default=None),
    save_snapshot: bool = Query(default=False),
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> ComparisonResponse:
    return compare_sessions(
        uid=user.uid,
        previous_session_id=previous_session_id,
        latest_session_id=latest_session_id,
        save_snapshot=save_snapshot,
    )


# --- Module 5: Adaptive Daily Communication Challenges ---
@router.get("/challenges/daily", response_model=DailyChallengesResponse)
async def get_daily_challenges_endpoint(
    refresh: bool = Query(default=False),
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> DailyChallengesResponse:
    return await get_daily_challenges(user.uid, force_refresh=refresh)


@router.post("/challenges/complete", response_model=CompleteChallengeResponse)
async def complete_daily_challenge_endpoint(
    payload: CompleteChallengeRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> CompleteChallengeResponse:
    return await complete_daily_challenge(
        uid=user.uid,
        challenge_id=payload.challenge_id,
        challenge_type=payload.challenge_type,
        prompt=payload.prompt,
        response_text=payload.response_text,
        duration_seconds=payload.duration_seconds,
    )


# --- Module 6: AI Answer Structure Analyzer (STAR) ---
@router.post("/star/analyze", response_model=StarAnalysisResponse)
async def analyze_star_endpoint(
    payload: StarAnalysisRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> StarAnalysisResponse:
    return await analyze_star_structure(
        uid=user.uid,
        question=payload.question,
        answer_text=payload.answer_text,
        save_session=payload.save_session,
    )


@router.get("/star/history")
def list_star_history(
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return {"items": list_star_analyses(user.uid)}


# --- Module 7: Regional Language-to-English Communication Coach ---
@router.post("/regional/translate", response_model=RegionalTranslateResponse)
async def translate_regional_endpoint(
    payload: RegionalTranslateRequest,
    _user: AuthenticatedUser = Depends(verify_firebase_token),
) -> RegionalTranslateResponse:
    return await translate_regional_to_english(
        source_language=payload.source_language,
        source_text=payload.source_text,
        context=payload.context,
    )


@router.post("/regional/evaluate-speech", response_model=RegionalPracticeEvaluateResponse)
async def evaluate_regional_speech_endpoint(
    source_language: str = Form(...),
    source_text: str = Form(...),
    target_english: str = Form(...),
    spoken_transcript: str = Form(...),
    duration_seconds: float = Form(default=0.0),
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> RegionalPracticeEvaluateResponse:
    return await evaluate_regional_spoken_practice(
        uid=user.uid,
        source_language=source_language,
        source_text=source_text,
        target_english=target_english,
        spoken_transcript=spoken_transcript,
        duration_seconds=duration_seconds,
    )


@router.get("/regional/history")
def list_regional_history_endpoint(
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    return {"items": list_regional_history(user.uid)}
