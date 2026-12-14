from io import BytesIO
from unittest.mock import AsyncMock, patch

from docx import Document
from fastapi.testclient import TestClient

from app.core.firebase_admin import AuthenticatedUser, verify_firebase_token
from app.main import app
from app.services.comparison.comparator import compare_sessions
from app.services.resume_interview.simulator import extract_resume_text
from app.services.weakness_detector.detector import _aggregate_session_patterns


def _override_auth() -> AuthenticatedUser:
    return AuthenticatedUser(uid="uid-adv-test", email="learner@skillvox.ai", name="Learner")


def test_docx_resume_extraction_reads_real_content() -> None:
    doc = Document()
    doc.add_paragraph("Rohit Kumar - Final Year Computer Science Student")
    doc.add_paragraph("Skills: Python, FastAPI, React, TypeScript, Firebase, Flutter")
    buf = BytesIO()
    doc.save(buf)

    text = extract_resume_text(buf.getvalue(), "resume.docx")
    assert "Python, FastAPI, React" in text


def test_resume_rejects_unsupported_file_extension() -> None:
    app.dependency_overrides[verify_firebase_token] = _override_auth
    client = TestClient(app)
    resp = client.post(
        "/api/v1/resume-interview/prepare",
        data={"job_description": "Looking for a Backend Engineer with Python and FastAPI."},
        files={"resume": ("notes.txt", b"hello world resume text", "text/plain")},
    )
    app.dependency_overrides.clear()
    assert resp.status_code == 400
    assert "Unsupported resume format" in resp.json()["detail"]


def test_weakness_aggregation_detects_repeated_fillers_and_grammar() -> None:
    sample_sessions = [
        {
            "sessionId": "s1",
            "type": "communication",
            "scores": {"grammar": 62, "fluency": 68, "vocabulary": 74, "clarity": 70, "overall": 68.5},
            "speakingMetrics": {"words_per_minute": 172, "filler_words_found": ["um (4)", "like (2)"]},
            "feedback": {"grammarErrors": [{"explanation": "Subject-verb agreement"}]},
        },
        {
            "sessionId": "s2",
            "type": "communication",
            "scores": {"grammar": 66, "fluency": 70, "vocabulary": 76, "clarity": 74, "overall": 71.5},
            "speakingMetrics": {"words_per_minute": 170, "filler_words_found": ["um (3)"]},
            "feedback": {"grammarErrors": [{"explanation": "Subject-verb agreement"}]},
        },
    ]

    agg = _aggregate_session_patterns(sample_sessions)
    assert agg["sessions_analyzed"] == 2
    assert agg["total_filler_words"] == 9
    assert agg["average_scores"]["grammar"] == 64.0
    patterns = [p.pattern for p in agg["repeated_mistakes"]]
    assert any("um" in p for p in patterns)
    assert any("Subject-verb agreement" in p for p in patterns)


def test_before_after_comparison_computes_real_deltas() -> None:
    sessions = [
        {
            "sessionId": "latest",
            "question": "Explain REST APIs",
            "createdAt": "2026-12-13T10:00:00Z",
            "scores": {"overall": 84, "grammar": 86, "fluency": 82, "clarity": 85},
            "speakingMetrics": {"words_per_minute": 138, "filler_word_count": 1},
        },
        {
            "sessionId": "older",
            "question": "Introduce yourself",
            "createdAt": "2026-12-10T10:00:00Z",
            "scores": {"overall": 68, "grammar": 70, "fluency": 65, "clarity": 70},
            "speakingMetrics": {"words_per_minute": 110, "filler_word_count": 5},
        },
    ]

    with (
        patch("app.services.comparison.comparator.list_user_records", side_effect=[sessions, []]),
        patch("app.services.comparison.comparator.save_user_record", return_value="cmp-1"),
    ):
        res = compare_sessions("uid-adv-test", save_snapshot=True)

    assert res.has_enough_sessions is True
    assert res.comparison_id == "cmp-1"
    overall_delta = next(d for d in res.metric_deltas if d.metric == "Overall Score (%)")
    assert overall_delta.delta == 16.0
    assert overall_delta.improved is True
    filler_delta = next(d for d in res.metric_deltas if d.metric == "Filler Words")
    assert filler_delta.delta == -4.0
    assert filler_delta.improved is True


def test_star_analyzer_and_gd_and_regional_endpoints_with_mocked_llm() -> None:
    app.dependency_overrides[verify_firebase_token] = _override_auth
    client = TestClient(app)

    star_mock = {
        "overall_score": 78,
        "sections": {
            "situation": {"present": True, "score": 85, "feedback": "Clear context."},
            "task": {"present": True, "score": 80, "feedback": "Goal stated."},
            "action": {"present": True, "score": 82, "feedback": "Concrete steps."},
            "result": {"present": False, "score": 40, "feedback": "Missing measurable outcome."},
        },
        "missing_sections": ["Result"],
        "improved_answer": "Structured STAR answer...",
        "suggestions": ["Add a quantifiable result."],
    }

    with (
        patch(
            "app.services.star_analyzer.analyzer.generate_structured_json",
            new=AsyncMock(return_value=("gemini", star_mock, None)),
        ),
        patch("app.services.star_analyzer.analyzer.save_user_record", return_value="star-1"),
    ):
        star_resp = client.post(
            "/api/v1/star/analyze",
            json={
                "question": "Tell me about a time you resolved a bug.",
                "answer_text": "During my internship our API crashed so I profiled the database query and fixed it.",
            },
        )
    assert star_resp.status_code == 200
    assert star_resp.json()["missing_sections"] == ["Result"]
    assert star_resp.json()["analysis_id"] == "star-1"

    gd_topics = client.get("/api/v1/group-discussion/topics")
    assert gd_topics.status_code == 200
    assert len(gd_topics.json()["topics"]) >= 3

    reg_mock = {
        "natural_english": "Could you please share the updated project timeline?",
        "structure_explanation": "Uses polite modal 'Could you please...'",
        "useful_expressions": ["share the updated timeline"],
        "pronunciation_guide": "kud yoo pleez shair...",
    }
    with patch(
        "app.services.regional_coach.coach.generate_structured_json",
        new=AsyncMock(return_value=("gemini", reg_mock, None)),
    ):
        reg_resp = client.post(
            "/api/v1/regional/translate",
            json={
                "source_language": "Hindi",
                "source_text": "Kya aap mujhe updated project timeline bhej sakte hain?",
            },
        )
    assert reg_resp.status_code == 200
    assert "updated project timeline" in reg_resp.json()["natural_english"]

    app.dependency_overrides.clear()
