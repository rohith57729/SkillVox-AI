from typing import Any

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status,
)

from app.core.firebase_admin import (
    AuthenticatedUser,
    get_firestore_client,
    list_user_records,
    save_practice_session_and_update_progress,
    verify_firebase_token,
)
from app.services.advanced_lab.lab_store import rebuild_digital_twin_and_heatmap
from app.services.live_recording.analyzer import (
    LIVE_RECORDING_TOPICS,
    analyze_live_recording,
    build_live_before_after,
)
from app.services.speech_to_text.transcriber import (
    read_upload_with_limit,
    resolve_audio_mime_type,
    transcribe_audio,
)
from app.services.weakness_detector.detector import build_and_save_weakness_report

router = APIRouter(prefix="/api/v1/live-recording", tags=["live-recording"])


async def _refresh_insights_best_effort(uid: str) -> None:
    try:
        await build_and_save_weakness_report(uid)
        await rebuild_digital_twin_and_heatmap(uid, use_ai=False)
    except Exception:
        pass


@router.get("/topics")
def get_live_recording_topics() -> dict[str, Any]:
    """Return curated topic categories for live voice recording practice."""
    return {"categories": LIVE_RECORDING_TOPICS}


@router.post("/analyze")
async def analyze_live_recording_endpoint(
    background_tasks: BackgroundTasks,
    topic_category: str = Form(default="general"),
    topic: str = Form(default="Free speaking practice"),
    transcript: str = Form(default=""),
    duration_seconds: float = Form(default=0.0),
    audio_storage_path: str | None = Form(default=None),
    audio_url: str | None = Form(default=None),
    save_session: bool = Form(default=True),
    audio: UploadFile | None = File(default=None),
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    """Transcribe (if needed), analyze speech & communication quality, save to Firebase, and return Before vs After."""
    audio_bytes: bytes | None = None
    filename = "live_recording.webm"
    mime_type = "audio/webm"
    if audio is not None:
        audio_bytes = await read_upload_with_limit(audio)
        filename = audio.filename or filename
        mime_type = resolve_audio_mime_type(audio.content_type, filename)

    cleaned_transcript = transcript.strip()
    stt_provider: str | None = None
    stt_setup_message: str | None = None

    if not cleaned_transcript and audio_bytes:
        stt = await transcribe_audio(
            audio_bytes=audio_bytes,
            filename=filename,
            content_type=mime_type,
            duration_seconds=duration_seconds if duration_seconds > 0 else None,
        )
        cleaned_transcript = (stt.transcript or "").strip()
        stt_provider = stt.provider
        stt_setup_message = stt.setup_message

    if not cleaned_transcript:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=stt_setup_message
            or "No spoken transcript was found. Please record speech or enter text before analyzing.",
        )

    result = await analyze_live_recording(
        topic_category=topic_category,
        topic=topic,
        transcript=cleaned_transcript,
        duration_seconds=max(0.0, duration_seconds),
        audio_bytes=audio_bytes,
        filename=filename,
        content_type=mime_type,
    )
    result["stt_provider"] = stt_provider

    if save_session and result.get("scores") is not None:
        session_id, _ = save_practice_session_and_update_progress(
            uid=user.uid,
            session_data={
                "type": "live_recording",
                "title": topic,
                "topicCategory": topic_category,
                "question": topic,
                "transcribedText": cleaned_transcript,
                "correctedText": result.get("corrected_text"),
                "audioStoragePath": audio_storage_path,
                "audioUrl": audio_url,
                "scores": result.get("scores"),
                "metrics": result.get("speaking_metrics"),
                "speechAnalytics": result.get("speech_analytics"),
                "pronunciation": result.get("pronunciation"),
                "pronunciationTips": result.get("pronunciation_tips") or [],
                "grammarErrors": result.get("grammar_errors") or [],
                "vocabularySuggestions": result.get("vocabulary_suggestions") or [],
                "strengths": result.get("strengths") or [],
                "feedback": result.get("recommendations") or [],
                "performanceSummary": result.get("performance_summary"),
            },
        )
        result["session_id"] = session_id
        background_tasks.add_task(_refresh_insights_best_effort, user.uid)

    try:
        all_sessions = list_user_records("practice_sessions", user.uid, limit=50)
        live_sessions = [s for s in all_sessions if s.get("type") == "live_recording"]
        result["before_after"] = build_live_before_after(live_sessions)
    except Exception:
        result["before_after"] = build_live_before_after([])

    return result


@router.get("/history")
def get_live_recording_history(
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    """Fetch saved live recordings and Before vs After comparison for the authenticated user."""
    all_sessions = list_user_records("practice_sessions", user.uid, limit=60)
    live_sessions = [s for s in all_sessions if s.get("type") == "live_recording"]
    return {
        "recordings": live_sessions,
        "before_after": build_live_before_after(live_sessions),
    }


@router.delete("/{session_id}")
def delete_live_recording(
    session_id: str,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    """Delete a user's live recording session from Firestore (and Storage if stored)."""
    db = get_firestore_client()
    ref = db.collection("practice_sessions").document(session_id)
    snap = ref.get()
    data = snap.to_dict() or {}
    if not snap.exists or data.get("userId") != user.uid:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Live recording not found.",
        )

    storage_path = data.get("audioStoragePath")
    ref.delete()

    storage_deleted = False
    if isinstance(storage_path, str) and storage_path.startswith(f"users/{user.uid}/"):
        try:
            from firebase_admin import storage as fb_storage

            bucket = fb_storage.bucket()
            if bucket is not None:
                blob = bucket.blob(storage_path)
                if blob.exists():
                    blob.delete()
                    storage_deleted = True
        except Exception:
            pass

    return {"deleted": session_id, "storage_deleted": storage_deleted}
