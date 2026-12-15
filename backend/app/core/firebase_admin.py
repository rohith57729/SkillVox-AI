import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import firebase_admin

_logger = logging.getLogger(__name__)
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth, credentials, firestore

from app.core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    """Verified Firebase user extracted from an ID token."""

    uid: str
    email: str = ""
    name: str = ""


def _resolve_credentials_path() -> Path | None:
    if not settings.google_application_credentials:
        return None
    cred_path = Path(settings.google_application_credentials)
    if not cred_path.is_absolute():
        cred_path = Path(__file__).resolve().parents[2] / cred_path
    return cred_path if cred_path.is_file() else None


def initialize_firebase() -> tuple[bool, str]:
    """Initialize Firebase Admin SDK safely if credentials are present."""
    if firebase_admin._apps:
        return True, "Firebase Admin initialized."

    cred_path = _resolve_credentials_path()
    options: dict[str, str] = {}
    if settings.firebase_project_id:
        options["projectId"] = settings.firebase_project_id

    if cred_path is not None:
        cred = credentials.Certificate(str(cred_path))
        firebase_admin.initialize_app(cred, options or None)
        return True, f"Firebase Admin initialized with service account ({cred_path.name})."

    return (
        False,
        "Firebase Admin credentials not configured. Place serviceAccountKey.json in backend/ "
        "and set GOOGLE_APPLICATION_CREDENTIALS and FIREBASE_PROJECT_ID in backend/.env.",
    )


def get_firebase_status() -> dict[str, Any]:
    """Return current Firebase Admin readiness without exposing secrets."""
    ready, detail = initialize_firebase()
    return {
        "configured": ready,
        "project_id_set": bool(settings.firebase_project_id.strip()),
        "detail": detail,
    }


def get_firestore_client() -> Any:
    """Return a Firestore client or raise 503 if Firebase Admin is not configured."""
    ready, detail = initialize_firebase()
    if not ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=detail,
        )
    return firestore.client()


def verify_firebase_token(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AuthenticatedUser:
    """Verify Firebase ID token from Authorization: Bearer <token> header."""
    if creds is None or not creds.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token.",
        )

    ready, detail = initialize_firebase()
    if not ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=detail,
        )

    try:
        decoded = auth.verify_id_token(creds.credentials)
    except Exception as exc:
        _logger.warning("Firebase ID token verification failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Firebase ID token.",
        ) from exc

    return AuthenticatedUser(
        uid=decoded["uid"],
        email=decoded.get("email", "") or "",
        name=decoded.get("name", "") or "",
    )


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_user_profile(uid: str) -> dict[str, Any] | None:
    """Fetch user document from users/{uid}."""
    db = get_firestore_client()
    doc = db.collection("users").document(uid).get()
    return doc.to_dict() if doc.exists else None


def upsert_user_profile(uid: str, data: dict[str, Any]) -> dict[str, Any]:
    """Create or update users/{uid} profile fields."""
    db = get_firestore_client()
    ref = db.collection("users").document(uid)
    existing = ref.get()
    now = _utc_now()
    payload = {**data, "uid": uid, "updatedAt": now}
    if not existing.exists:
        payload["createdAt"] = now
    ref.set(payload, merge=True)
    updated = ref.get()
    return updated.to_dict() or payload


def get_user_progress(uid: str) -> dict[str, Any] | None:
    """Fetch progress document from progress/{uid}."""
    db = get_firestore_client()
    doc = db.collection("progress").document(uid).get()
    return doc.to_dict() if doc.exists else None


def save_practice_session_and_update_progress(
    uid: str,
    session_data: dict[str, Any],
) -> tuple[str, dict[str, Any] | None]:
    """Store a practice session in practice_sessions and update rolling averages in progress/{uid}."""
    db = get_firestore_client()
    now = _utc_now()
    doc_ref = db.collection("practice_sessions").document()
    record = {
        **session_data,
        "sessionId": doc_ref.id,
        "userId": uid,
        "createdAt": now,
    }
    doc_ref.set(record)

    scores = session_data.get("scores") or {}
    updated_progress: dict[str, Any] | None = None
    if scores:
        progress_ref = db.collection("progress").document(uid)

        @firestore.transactional
        def _update_progress_tx(transaction) -> dict[str, Any]:
            snap = progress_ref.get(transaction=transaction)
            prev = snap.to_dict() if snap.exists else {}
            prev_count = int(prev.get("completedSessions", 0))
            new_count = prev_count + 1

            def rolling_avg(key: str, score_key: str) -> float:
                new_val = float(scores.get(score_key, 0.0))
                if prev_count <= 0 or key not in prev:
                    return round(new_val, 2)
                return round(((float(prev[key]) * prev_count) + new_val) / new_count, 2)

            grammar_score = rolling_avg("grammarScore", "grammar")
            fluency_score = rolling_avg("fluencyScore", "fluency")
            vocabulary_score = rolling_avg("vocabularyScore", "vocabulary")
            clarity_score = rolling_avg("clarityScore", "clarity")
            overall_score = round(
                (grammar_score + fluency_score + vocabulary_score + clarity_score) / 4.0,
                2,
            )

            tx_payload = {
                "userId": uid,
                "grammarScore": grammar_score,
                "fluencyScore": fluency_score,
                "vocabularyScore": vocabulary_score,
                "clarityScore": clarity_score,
                "overallScore": overall_score,
                "completedSessions": new_count,
                "updatedAt": now,
            }
            transaction.set(progress_ref, tx_payload, merge=True)
            return tx_payload

        updated_progress = _update_progress_tx(db.transaction())

    return doc_ref.id, updated_progress


def save_interview_session(uid: str, interview_data: dict[str, Any]) -> str:
    """Persist an interview session document in interview_sessions."""
    db = get_firestore_client()
    doc_ref = db.collection("interview_sessions").document()
    record = {
        **interview_data,
        "interviewId": doc_ref.id,
        "userId": uid,
        "createdAt": _utc_now(),
    }
    doc_ref.set(record)
    return doc_ref.id


def get_user_document(collection_name: str, doc_id: str) -> dict[str, Any] | None:
    """Fetch a single document by ID from Firestore."""
    db = get_firestore_client()
    doc = db.collection(collection_name).document(doc_id).get()
    return doc.to_dict() if doc.exists else None


def set_user_document(
    collection_name: str,
    doc_id: str,
    data: dict[str, Any],
    merge: bool = True,
) -> dict[str, Any]:
    """Create or update a document owned by a user at doc_id."""
    db = get_firestore_client()
    now = _utc_now()
    payload = {**data, "userId": doc_id, "updatedAt": now}
    ref = db.collection(collection_name).document(doc_id)
    ref.set(payload, merge=merge)
    return payload


def save_user_record(
    collection_name: str,
    uid: str,
    data: dict[str, Any],
    id_field: str = "id",
) -> str:
    """Create an auto-ID Firestore record owned by uid."""
    db = get_firestore_client()
    doc_ref = db.collection(collection_name).document()
    record = {
        **data,
        id_field: doc_ref.id,
        "userId": uid,
        "createdAt": _utc_now(),
    }
    doc_ref.set(record)
    return doc_ref.id


def list_user_records(
    collection_name: str,
    uid: str,
    limit: int = 25,
) -> list[dict[str, Any]]:
    """Query records owned by uid ordered by createdAt descending."""
    db = get_firestore_client()
    safe_limit = max(1, min(limit, 100))
    docs = (
        db.collection(collection_name)
        .where("userId", "==", uid)
        .order_by("createdAt", direction="DESCENDING")
        .limit(safe_limit)
        .stream()
    )
    return [doc.to_dict() for doc in docs]
