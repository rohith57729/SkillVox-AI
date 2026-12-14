from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.core.firebase_admin import AuthenticatedUser, verify_firebase_token
from app.main import app


def _override_auth() -> AuthenticatedUser:
    return AuthenticatedUser(uid="test-uid-123", email="student@example.com", name="Test Student")


def test_protected_endpoints_require_bearer_token() -> None:
    app.dependency_overrides.clear()
    client = TestClient(app)

    resp = client.post(
        "/api/v1/analysis/grammar",
        json={"text": "She go to school everyday."},
    )
    assert resp.status_code == 401


def test_communication_analysis_without_ai_keys_returns_honest_setup_message() -> None:
    app.dependency_overrides[verify_firebase_token] = _override_auth
    client = TestClient(app)

    with (
        patch("app.core.config.settings.gemini_api_key", ""),
        patch("app.core.config.settings.openai_api_key", ""),
    ):
        resp = client.post(
            "/api/v1/analysis/communication",
            json={
                "question": "Introduce yourself.",
                "transcript": "Um I am a computer science student.",
                "duration_seconds": 3.5,
                "save_session": False,
            },
        )

    app.dependency_overrides.clear()
    assert resp.status_code == 200
    body = resp.json()
    assert body["ai_configured"] is False
    assert body["scores"] is None
    assert "No AI language model API key is configured" in body["setup_message"]
    assert body["speaking_metrics"]["word_count"] == 7
    assert body["speaking_metrics"]["filler_word_count"] == 1


def test_communication_analysis_with_mocked_ai_and_firestore_save() -> None:
    app.dependency_overrides[verify_firebase_token] = _override_auth
    client = TestClient(app)

    mock_ai_payload = {
        "scores": {
            "grammar": 82,
            "vocabulary": 78,
            "fluency": 80,
            "clarity": 85,
            "relevance": 90,
        },
        "corrected_text": "I am a final-year computer science student passionate about backend systems.",
        "grammar_errors": [],
        "vocabulary_suggestions": ["Use 'passionate about' or 'focused on' for stronger clarity."],
        "strengths": ["Direct and relevant introduction."],
        "recommendations": ["Add one concrete project outcome."],
    }

    with (
        patch(
            "app.services.communication_analysis.evaluator.generate_structured_json",
            new=AsyncMock(return_value=("gemini", mock_ai_payload, None)),
        ),
        patch(
            "app.api.routes.analysis.save_practice_session_and_update_progress",
            return_value=("sess-abc-123", {"overallScore": 83.0}),
        ) as mock_save,
    ):
        resp = client.post(
            "/api/v1/analysis/communication",
            json={
                "question": "Introduce yourself.",
                "transcript": "I am a final-year computer science student.",
                "duration_seconds": 3.5,
                "save_session": True,
            },
        )

    app.dependency_overrides.clear()
    assert resp.status_code == 200
    body = resp.json()
    assert body["ai_configured"] is True
    assert body["provider"] == "gemini"
    assert body["session_id"] == "sess-abc-123"
    assert body["scores"]["overall"] == 83.0
    mock_save.assert_called_once()


def test_pronunciation_unconfigured_returns_honest_message() -> None:
    app.dependency_overrides[verify_firebase_token] = _override_auth
    client = TestClient(app)

    with (
        patch("app.core.config.settings.azure_speech_key", ""),
        patch("app.core.config.settings.azure_speech_region", ""),
        patch("app.core.config.settings.openai_api_key", ""),
        patch("app.core.config.settings.gemini_api_key", ""),
    ):
        resp = client.post(
            "/api/v1/speech/pronunciation",
            data={"expected_text": "Effective communication builds confidence."},
            files={"audio": ("sample.wav", b"RIFF0000WAVEfmt ", "audio/wav")},
        )

    app.dependency_overrides.clear()
    assert resp.status_code == 200
    body = resp.json()
    assert body["pronunciation_service_configured"] is False
    assert body["assessment_mode"] == "unconfigured"
    assert body["accuracy_score"] is None
    assert "Azure Speech Pronunciation Assessment is not configured" in body["setup_message"]
