from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from app.core.firebase_admin import AuthenticatedUser, verify_firebase_token
from app.main import app
from app.services.speech_analytics.analytics import analyze_speech_detailed


def _override_auth() -> AuthenticatedUser:
    return AuthenticatedUser(uid="uid-platform-test", email="user@skillvox.ai", name="User")


def test_language_capabilities_lists_all_12_languages() -> None:
    client = TestClient(app)
    resp = client.get("/api/v1/languages/capabilities")
    assert resp.status_code == 200
    langs = resp.json()["languages"]
    names = {l["name"] for l in langs}
    expected = {
        "English",
        "Telugu",
        "Hindi",
        "Tamil",
        "Kannada",
        "Malayalam",
        "Spanish",
        "French",
        "German",
        "Japanese",
        "Korean",
        "Arabic",
    }
    assert names == expected
    telugu = next(l for l in langs if l["name"] == "Telugu")
    assert telugu["azure_phoneme_supported"] is False


def test_speech_analytics_detects_hedging_fillers_repetitions_and_timestamps() -> None:
    transcript = (
        "Um I think maybe we should work on the API API integration. "
        "Kind of like it helps users learn faster."
    )
    res = analyze_speech_detailed(transcript=transcript, duration_seconds=10.0, target_duration_seconds=15.0)
    assert res.word_count > 10
    assert res.filler_word_count >= 2
    assert res.hedging_count >= 3
    assert len(res.repeated_words) >= 1
    assert len(res.detected_issues) >= 3
    assert any(issue.approx_timestamp_seconds is not None for issue in res.detected_issues)


def test_roleplay_elsa_and_exam_endpoints_with_mocked_llm() -> None:
    app.dependency_overrides[verify_firebase_token] = _override_auth
    client = TestClient(app)

    rp_mock = {
        "ai_reply": "Thanks for sharing that! Could you give a concrete metric?",
        "follow_up_question": "How much latency did you reduce?",
        "inline_grammar_tip": None,
    }
    with patch(
        "app.services.roleplay.coach.generate_structured_json",
        new=AsyncMock(return_value=("gemini", rp_mock, None)),
    ):
        rp_resp = client.post(
            "/api/v1/roleplay/turn",
            json={
                "scenario": "Software Engineer Interview",
                "mode": "interview_roleplay",
                "persona": {
                    "name": "Vikram",
                    "role": "Strict Interviewer",
                    "personality": "Analytical",
                },
                "history": [],
                "user_message": "I optimized our backend database queries.",
            },
        )
    assert rp_resp.status_code == 200
    assert "concrete metric" in rp_resp.json()["ai_reply"]

    elsa_mock = {
        "phonetic_ipa": "/prəˌnʌnsiˈeɪʃən/",
        "syllable_breakdown": ["pro", "nun", "ci", "A", "tion"],
        "word_stress_guide": ["Stress the 4th syllable: -A-"],
        "intonation_pattern": "Falling tone at end of statement.",
        "sound_tips": ["Pronounce 'ci' as /si/."],
        "practice_drills": ["Clear pronunciation improves confidence."],
    }
    with patch(
        "app.services.elsa_learning.coach.generate_structured_json",
        new=AsyncMock(return_value=("gemini", elsa_mock, None)),
    ):
        elsa_resp = client.post(
            "/api/v1/elsa/phonetics",
            json={"text": "pronunciation", "accent": "en-US"},
        )
    assert elsa_resp.status_code == 200
    assert elsa_resp.json()["phonetic_ipa"] == "/prəˌnʌnsiˈeɪʃən/"

    exam_mock = {
        "estimated_practice_band": "Practice Band ~7.0",
        "scores": {
            "fluency_and_coherence": 78,
            "lexical_resource": 75,
            "grammatical_accuracy": 80,
            "task_achievement": 82,
        },
        "strengths": ["Clear main idea"],
        "improvements": ["Add an example"],
        "model_response": "Sample response...",
    }
    with patch(
        "app.services.elsa_learning.coach.generate_structured_json",
        new=AsyncMock(return_value=("gemini", exam_mock, None)),
    ):
        ex_resp = client.post(
            "/api/v1/elsa/exam-evaluate",
            json={
                "exam": "IELTS",
                "task_type": "speaking",
                "prompt": "Describe a skill you learned.",
                "response_text": "I learned Python to build web backends.",
                "duration_seconds": 5.0,
            },
        )
    assert ex_resp.status_code == 200
    assert "not an official" in ex_resp.json()["disclaimer"]

    app.dependency_overrides.clear()
