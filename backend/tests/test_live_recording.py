from fastapi.testclient import TestClient

from app.core.firebase_admin import AuthenticatedUser, verify_firebase_token
from app.main import app
from app.services.live_recording.analyzer import build_live_before_after


def test_live_recording_topics_returns_all_four_categories() -> None:
    client = TestClient(app)
    resp = client.get("/api/v1/live-recording/topics")
    assert resp.status_code == 200
    categories = resp.json()["categories"]
    assert set(categories.keys()) == {"interviews", "presentations", "debates", "general"}
    for key in categories:
        assert len(categories[key]) >= 3


def test_live_before_after_comparison_computes_real_deltas() -> None:
    sessions = [
        {
            "type": "live_recording",
            "question": "Latest Pitch",
            "scores": {"overall": 85.0, "grammar": 88.0, "fluency": 82.0, "vocabulary": 84.0, "clarity": 86.0},
            "metrics": {"words_per_minute": 132.0, "filler_word_count": 1},
        },
        {
            "type": "live_recording",
            "question": "Baseline Pitch",
            "scores": {"overall": 70.0, "grammar": 72.0, "fluency": 68.0, "vocabulary": 70.0, "clarity": 70.0},
            "metrics": {"words_per_minute": 100.0, "filler_word_count": 5},
        },
    ]
    comp = build_live_before_after(sessions)
    assert comp["has_enough_sessions"] is True
    overall_delta = next(d for d in comp["metric_deltas"] if d["metric"] == "Overall Score")
    assert overall_delta["delta"] == 15.0
    assert overall_delta["improved"] is True
    filler_delta = next(d for d in comp["metric_deltas"] if d["metric"] == "Filler Words")
    assert filler_delta["delta"] == -4.0
    assert filler_delta["improved"] is True


def test_live_recording_analyze_and_history_with_mocked_ai(monkeypatch) -> None:
    async def fake_json(system_prompt: str, user_prompt: str, temperature: float = 0.2):
        return (
            "gemini",
            {
                "scores": {
                    "grammar": 78,
                    "vocabulary": 82,
                    "fluency": 80,
                    "clarity": 84,
                    "relevance": 86,
                },
                "corrected_text": "I built an automated study scheduler for my final-year project.",
                "grammar_errors": [
                    {
                        "original": "I builded a scheduler",
                        "correction": "I built a scheduler",
                        "explanation": "Use irregular past tense 'built'.",
                    }
                ],
                "vocabulary_suggestions": ["implemented", "architected"],
                "pronunciation_tips": ["Enunciate final -ed consonants clearly."],
                "strengths": ["Clear project focus"],
                "recommendations": ["Replace irregular verb forms carefully."],
                "performance_summary": "Good structure with minor verb tense slips.",
            },
            None,
        )

    saved_records: list[dict] = []

    def fake_save(uid: str, session_data: dict):
        saved_records.append({"uid": uid, **session_data})
        return "live-rec-1", {}

    def fake_list(collection: str, uid: str, limit: int = 50):
        return saved_records

    monkeypatch.setattr("app.services.live_recording.analyzer.generate_structured_json", fake_json)
    monkeypatch.setattr("app.api.routes.live_recording.save_practice_session_and_update_progress", fake_save)
    monkeypatch.setattr("app.api.routes.live_recording.list_user_records", fake_list)
    app.dependency_overrides[verify_firebase_token] = lambda: AuthenticatedUser(
        uid="test-user", email="t@example.com", name="Tester"
    )
    try:
        client = TestClient(app)
        resp = client.post(
            "/api/v1/live-recording/analyze",
            data={
                "topic_category": "interviews",
                "topic": "Tell me about your project",
                "transcript": "Um I builded a scheduler for my final year project like yesterday.",
                "duration_seconds": "10.0",
                "save_session": "true",
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["session_id"] == "live-rec-1"
        assert body["speaking_metrics"]["filler_word_count"] >= 2
        assert body["grammar_errors"][0]["correction"] == "I built a scheduler"
        assert body["scores"]["overall"] == 82.0

        hist = client.get("/api/v1/live-recording/history")
        assert hist.status_code == 200
        assert len(hist.json()["recordings"]) == 1
    finally:
        app.dependency_overrides.clear()
