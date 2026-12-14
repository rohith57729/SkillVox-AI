from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from app.core.firebase_admin import AuthenticatedUser, verify_firebase_token
from app.main import app
from app.services.advanced_lab.lab_store import rebuild_digital_twin_and_heatmap


def _override_auth() -> AuthenticatedUser:
    return AuthenticatedUser(uid="uid-lab-test", email="lab@skillvox.ai", name="Lab User")


def test_debate_viva_salary_meeting_and_listening_endpoints() -> None:
    app.dependency_overrides[verify_firebase_token] = _override_auth
    client = TestClient(app)

    topics_resp = client.get("/api/v1/lab/debate/topics")
    assert topics_resp.status_code == 200
    assert "Technology" in topics_resp.json()["categories"]

    with patch(
        "app.services.advanced_lab.simulators.generate_structured_json",
        new=AsyncMock(
            return_value=(
                "gemini",
                {"ai_rebuttal": "AI tools may create dependency.", "follow_up_question": "How do you prevent that?"},
                None,
            )
        ),
    ):
        d_resp = client.post(
            "/api/v1/lab/debate/turn",
            json={
                "topic": "AI coding assistants help students learn faster.",
                "user_stance": "for",
                "history": [],
                "user_argument": "AI assistants accelerate debugging and conceptual feedback.",
            },
        )
    assert d_resp.status_code == 200
    assert d_resp.json()["ai_configured"] is True

    with patch(
        "app.services.advanced_lab.simulators.generate_structured_json",
        new=AsyncMock(
            return_value=(
                "gemini",
                {"examiner_comment": "Good overview.", "next_question": "Why did you choose Firestore?"},
                None,
            )
        ),
    ):
        v_resp = client.post(
            "/api/v1/lab/viva/turn",
            json={
                "project_title": "SkillVox AI",
                "subject": "Final Year Project",
                "history": [{"speaker": "Examiner", "message": "Explain your architecture."}],
                "user_answer": "It uses React, Flutter, FastAPI, and Firebase.",
            },
        )
    assert v_resp.status_code == 200
    assert "Firestore" in v_resp.json()["next_question"]

    with (
        patch(
            "app.services.advanced_lab.drills.generate_structured_json",
            new=AsyncMock(
                return_value=(
                    "gemini",
                    {
                        "comprehension_score": 85,
                        "relevance_score": 90,
                        "strengths": ["Captured main action item"],
                        "weaknesses": [],
                        "suggestions": ["Mention timeline"],
                        "summary": "Strong active listening.",
                    },
                    None,
                )
            ),
        ),
        patch("app.services.advanced_lab.drills.save_lab_report", return_value="rep-listen-1"),
        patch("app.services.advanced_lab.drills.rebuild_digital_twin_and_heatmap", new=AsyncMock()),
    ):
        l_resp = client.post(
            "/api/v1/lab/listening/evaluate",
            json={
                "difficulty": "beginner",
                "passage": "The sprint review moved to Thursday at 3 PM.",
                "mcq_answers": [{"selected_index": 1, "correct_index": 1}],
                "spoken_question": "When is the sprint review?",
                "spoken_user_answer": "Thursday at 3 PM.",
            },
        )
    assert l_resp.status_code == 200
    assert l_resp.json()["overall_score"] == 91.67
    assert l_resp.json()["report_id"] == "rep-listen-1"

    app.dependency_overrides.clear()


def test_digital_twin_and_heatmap_builds_all_8_dimensions() -> None:
    import asyncio

    practice = [
        {
            "question": "Introduce yourself",
            "scores": {"grammar": 68, "vocabulary": 82, "fluency": 74, "relevance": 79, "overall": 75.8},
            "speakingMetrics": {
                "words_per_minute": 135,
                "filler_word_count": 3,
                "filler_words_found": ["um (3)"],
            },
            "feedback": {"grammarErrors": [{"explanation": "Tense shift"}]},
        }
    ]
    labs = [{"module": "listening", "overallScore": 88, "scores": {"clarity": 85}}]

    with (
        patch("app.services.advanced_lab.lab_store.list_user_records", side_effect=[practice, labs]),
        patch("app.services.advanced_lab.lab_store.set_user_document"),
    ):
        twin = asyncio.run(rebuild_digital_twin_and_heatmap("uid-lab-test", use_ai=False))

    assert twin.sessions_analyzed == 2
    assert len(twin.heatmap) == 8
    dims = {h.dimension: h for h in twin.heatmap}
    assert dims["Grammar"].status == "developing"
    assert dims["Vocabulary"].status == "strong"
    assert dims["Listening"].score == 88.0
    assert "never clones your voice" in twin.privacy_note.lower()
