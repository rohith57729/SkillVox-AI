from fastapi import APIRouter

from app.core.config import settings
from app.core.firebase_admin import get_firebase_status
from app.models.schemas import ServiceStatusItem, SystemStatusResponse
from app.services.ai_client import AI_SETUP_MESSAGE, get_active_llm_provider
from app.services.pronunciation_analysis.assessor import AZURE_SETUP_MESSAGE
from app.services.speech_to_text.transcriber import STT_SETUP_MESSAGE

router = APIRouter(tags=["system"])


@router.get("/health")
def health_check() -> dict[str, str]:
    """Return service health status."""
    return {"status": "ok", "environment": settings.app_env}


@router.get("/api/v1/status", response_model=SystemStatusResponse)
def system_status() -> SystemStatusResponse:
    """Report readiness of Firebase Admin and AI/Speech services without exposing keys."""
    llm_provider = get_active_llm_provider()
    stt_provider = (
        "openai-whisper"
        if settings.is_openai_configured
        else ("gemini-audio" if settings.is_gemini_configured else None)
    )

    return SystemStatusResponse(
        status="ok",
        environment=settings.app_env,
        firebase=get_firebase_status(),
        services={
            "speech_to_text": ServiceStatusItem(
                configured=settings.is_stt_configured,
                provider=stt_provider,
                detail="Ready." if settings.is_stt_configured else STT_SETUP_MESSAGE,
            ),
            "llm_analysis": ServiceStatusItem(
                configured=settings.is_llm_configured,
                provider=llm_provider,
                detail="Ready." if settings.is_llm_configured else AI_SETUP_MESSAGE,
            ),
            "pronunciation_assessment": ServiceStatusItem(
                configured=settings.is_azure_speech_configured,
                provider="azure-speech" if settings.is_azure_speech_configured else None,
                detail="Ready." if settings.is_azure_speech_configured else AZURE_SETUP_MESSAGE,
            ),
        },
    )
