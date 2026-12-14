from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"


def test_system_status_endpoint_reports_unconfigured_honestly() -> None:
    response = client.get("/api/v1/status")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "firebase" in data
    assert "services" in data
    for key in ("speech_to_text", "llm_analysis", "pronunciation_assessment"):
        assert key in data["services"]
        assert "configured" in data["services"][key]
        assert "detail" in data["services"][key]


def test_interview_questions_endpoint_filters_by_category() -> None:
    all_resp = client.get("/api/v1/interview/questions?category=all")
    assert all_resp.status_code == 200
    assert len(all_resp.json()["questions"]) >= 9

    tech_resp = client.get("/api/v1/interview/questions?category=technical")
    assert tech_resp.status_code == 200
    tech_questions = tech_resp.json()["questions"]
    assert len(tech_questions) >= 1
    assert all(q["category"] == "technical" for q in tech_questions)
