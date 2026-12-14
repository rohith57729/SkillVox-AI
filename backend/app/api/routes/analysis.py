from fastapi import APIRouter, BackgroundTasks, Depends

from app.core.firebase_admin import (
    AuthenticatedUser,
    save_practice_session_and_update_progress,
    verify_firebase_token,
)
from app.models.schemas import (
    CommunicationAnalysisRequest,
    CommunicationAnalysisResponse,
    GrammarAnalysisRequest,
    GrammarAnalysisResponse,
)
from app.services.advanced_lab.lab_store import rebuild_digital_twin_and_heatmap
from app.services.communication_analysis.evaluator import evaluate_communication
from app.services.grammar_analysis.analyzer import analyze_grammar
from app.services.weakness_detector.detector import build_and_save_weakness_report

router = APIRouter(prefix="/api/v1/analysis", tags=["analysis"])


async def _refresh_weakness_best_effort(uid: str) -> None:
    try:
        await build_and_save_weakness_report(uid)
        await rebuild_digital_twin_and_heatmap(uid, use_ai=False)
    except Exception:
        pass


@router.post("/grammar", response_model=GrammarAnalysisResponse)
async def analyze_grammar_endpoint(
    payload: GrammarAnalysisRequest,
    background_tasks: BackgroundTasks,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> GrammarAnalysisResponse:
    """Analyze grammar mistakes and provide vocabulary suggestions."""
    result = await analyze_grammar(text=payload.text, question=payload.question)
    if payload.save_session and result.ai_configured:
        session_id, _ = save_practice_session_and_update_progress(
            uid=user.uid,
            session_data={
                "type": "grammar",
                "question": payload.question or "Grammar Exercise",
                "transcribedText": payload.text,
                "scores": {
                    "grammar": result.grammar_score or 0.0,
                    "vocabulary": result.grammar_score or 0.0,
                    "fluency": result.grammar_score or 0.0,
                    "clarity": result.grammar_score or 0.0,
                    "relevance": result.grammar_score or 0.0,
                },
                "feedback": {
                    "correctedText": result.corrected_text,
                    "errors": [e.model_dump() for e in result.errors],
                    "vocabularySuggestions": result.vocabulary_suggestions,
                    "tips": result.feedback,
                },
            },
        )
        result.session_id = session_id
        background_tasks.add_task(_refresh_weakness_best_effort, user.uid)
    return result


@router.post("/communication", response_model=CommunicationAnalysisResponse)
async def analyze_communication_endpoint(
    payload: CommunicationAnalysisRequest,
    background_tasks: BackgroundTasks,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> CommunicationAnalysisResponse:
    """Evaluate speaking metrics, grammar, fluency, clarity, vocabulary, and relevance."""
    result = await evaluate_communication(
        question=payload.question,
        transcript=payload.transcript,
        duration_seconds=payload.duration_seconds,
    )
    if payload.save_session and result.ai_configured and result.scores is not None:
        session_id, _ = save_practice_session_and_update_progress(
            uid=user.uid,
            session_data={
                "type": "communication",
                "question": payload.question,
                "transcribedText": payload.transcript,
                "audioStoragePath": payload.audio_storage_path,
                "durationSeconds": payload.duration_seconds,
                "speakingMetrics": result.speaking_metrics.model_dump(),
                "scores": result.scores.model_dump(),
                "feedback": {
                    "correctedText": result.corrected_text,
                    "grammarErrors": [e.model_dump() for e in result.grammar_errors],
                    "vocabularySuggestions": result.vocabulary_suggestions,
                    "strengths": result.strengths,
                    "recommendations": result.recommendations,
                },
            },
        )
        result.session_id = session_id
        background_tasks.add_task(_refresh_weakness_best_effort, user.uid)
    return result
