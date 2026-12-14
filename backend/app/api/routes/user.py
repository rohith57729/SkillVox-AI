from typing import Any
from fastapi import APIRouter, Depends

from app.core.firebase_admin import (
    AuthenticatedUser,
    get_firestore_client,
    get_user_profile,
    get_user_progress,
    upsert_user_profile,
    verify_firebase_token,
)
from app.models.schemas import UserProfileUpdateRequest

router = APIRouter(prefix="/api/v1/users", tags=["users"])


@router.get("/me")
def get_my_profile(user: AuthenticatedUser = Depends(verify_firebase_token)) -> dict[str, Any]:
    """Return the authenticated user's profile from Firestore."""
    profile = get_user_profile(user.uid)
    if profile is None:
        return {
            "uid": user.uid,
            "email": user.email,
            "name": user.name,
            "exists": False,
        }
    return {**profile, "exists": True}


@router.put("/me")
def update_my_profile(
    payload: UserProfileUpdateRequest,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    """Create or update the authenticated user's profile in Firestore."""
    updates = payload.model_dump(exclude_none=True)
    if user.email:
        updates.setdefault("email", user.email)
    return upsert_user_profile(user.uid, updates)


@router.get("/me/progress")
def get_my_progress(user: AuthenticatedUser = Depends(verify_firebase_token)) -> dict[str, Any]:
    """Return the authenticated user's aggregated progress from Firestore."""
    progress = get_user_progress(user.uid)
    if progress is None:
        return {
            "userId": user.uid,
            "grammarScore": 0.0,
            "fluencyScore": 0.0,
            "vocabularyScore": 0.0,
            "clarityScore": 0.0,
            "overallScore": 0.0,
            "completedSessions": 0,
        }
    return progress


@router.get("/me/sessions")
def get_my_sessions(
    limit: int = 20,
    user: AuthenticatedUser = Depends(verify_firebase_token),
) -> dict[str, Any]:
    """Return recent practice sessions for the authenticated user."""
    db = get_firestore_client()
    safe_limit = max(1, min(limit, 50))
    docs = (
        db.collection("practice_sessions")
        .where("userId", "==", user.uid)
        .order_by("createdAt", direction="DESCENDING")
        .limit(safe_limit)
        .stream()
    )
    sessions = [doc.to_dict() for doc in docs]
    return {"userId": user.uid, "sessions": sessions}
