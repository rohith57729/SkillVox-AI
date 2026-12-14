from typing import Literal
from fastapi import APIRouter, Depends, Query

from app.core.firebase_admin import (
    AuthenticatedUser,
    save_interview_session,
    verify_firebase_token,
)
from app.models.schemas import (
    InterviewEvaluateRequest,
    InterviewEvaluateResponse,
    InterviewQuestionsResponse,
)
from app.services.mock_interview.interviewer import (
    evaluate_interview_answer,
    get_interview_questions,
)

router = APIRouter(prefix="/api/v1/interview", tags=["interview"])


@router.get("/questions", response_model=InterviewQuestionsResponse)
def list_interview_questions(
    category: Literal["all", "technical", "hr", "general"] = Query(default="all"),
) -> InterviewQuestionsResponse:
    """Return curated interview questions by category."""
    return InterviewQuestionsResponse(
        category=category,
        questions=get_interview_questions(category),
    )


@router.post("/evaluate", response_model=InterviewEvaluateResponse)
async def evaluate_interview_endpoint(
    payload: InterviewEvaluateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> InterviewEvaluateResponse:
    """Evaluate a mock interview answer and optionally persist to Firestore."""
    result = await evaluate_interview_answer(
        category=payload.category,
        question=payload.question,
        answer_transcript=payload.answer_transcript,
        duration_seconds=payload.duration_seconds,
    )
    if payload.save_session and result.ai_configured and result.scores is not None:
        interview_id = save_interview_session(
            uid=user.uid,
            interview_data={
                "category": payload.category,
                "questions": [payload.question],
                "answers": [
                    {
                        "question": payload.question,
                        "transcript": payload.answer_transcript,
                        "durationSeconds": payload.duration_seconds,
                        "speakingMetrics": result.speaking_metrics.model_dump(),
                    }
                ],
                "feedback": {
                    "strengths": result.strengths,
                    "improvements": result.improvements,
                    "sampleBetterAnswer": result.sample_better_answer,
                },
                "overallScore": result.scores.overall,
            },
        )
        result.interview_id = interview_id
    return result
