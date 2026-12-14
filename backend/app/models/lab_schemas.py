from typing import Any, Literal
from pydantic import BaseModel, Field

from app.models.schemas import SpeakingMetrics


# --- 1. AI Debate Arena ---
class DebateStartRequest(BaseModel):
    category: str = "Technology"
    topic: str | None = None
    user_stance: Literal["for", "against"] = "for"


class DebateTurnRequest(BaseModel):
    topic: str = Field(..., min_length=3, max_length=400)
    user_stance: Literal["for", "against"] = "for"
    history: list[dict[str, str]] = Field(default_factory=list)
    user_argument: str = Field(..., min_length=1, max_length=5000)


class DebateEvaluateRequest(BaseModel):
    topic: str
    user_stance: Literal["for", "against"] = "for"
    history: list[dict[str, str]] = Field(..., min_length=1)
    duration_seconds: float = Field(default=0.0, ge=0)


# --- 2. 60-Second Impromptu Speaking Challenge ---
class ImpromptuEvaluateRequest(BaseModel):
    topic: str = Field(..., min_length=3, max_length=500)
    transcript: str = Field(..., min_length=1, max_length=10000)
    duration_seconds: float = Field(..., ge=0)


# --- 3. Active Listening Trainer ---
class ListeningGenerateRequest(BaseModel):
    difficulty: Literal["beginner", "intermediate", "advanced"] = "beginner"
    context: str = "workplace situation"


class ListeningEvaluateRequest(BaseModel):
    difficulty: Literal["beginner", "intermediate", "advanced"] = "beginner"
    passage: str = Field(..., min_length=10, max_length=5000)
    mcq_answers: list[dict[str, Any]] = Field(default_factory=list)
    spoken_question: str
    spoken_user_answer: str = Field(..., min_length=1, max_length=5000)


# --- 4. AI Viva & Academic Presentation Simulator ---
class VivaTurnRequest(BaseModel):
    project_title: str = Field(..., min_length=2, max_length=300)
    subject: str = Field(..., min_length=2, max_length=200)
    history: list[dict[str, str]] = Field(default_factory=list)
    user_answer: str = Field(default="", max_length=6000)


class VivaEvaluateRequest(BaseModel):
    project_title: str
    subject: str
    history: list[dict[str, str]] = Field(..., min_length=1)
    duration_seconds: float = Field(default=0.0, ge=0)


# --- 5. Personal Communication Digital Twin & 8. Weakness Heatmap ---
class HeatmapDimension(BaseModel):
    dimension: str
    score: float
    status: Literal["strong", "developing", "needs_attention", "no_data"]
    trend_delta: float = 0.0
    detail: str


class DigitalTwinResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    privacy_note: str = (
        "Coaching profile only — summarizes your skill metrics and recurring patterns to "
        "personalize exercises. SkillVox AI never clones your voice or identity."
    )
    sessions_analyzed: int = 0
    vocabulary_level: str = "building"
    average_wpm: float = 0.0
    filler_word_average: float = 0.0
    repeated_mistakes: list[str] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    recommended_activities: list[dict[str, str]] = Field(default_factory=list)
    personalized_coach_directive: str = ""
    heatmap: list[HeatmapDimension] = Field(default_factory=list)
    session_history_points: list[dict[str, Any]] = Field(default_factory=list)
    setup_message: str | None = None


# --- 6. AI Salary Negotiation Simulator ---
class SalaryTurnRequest(BaseModel):
    role: str = Field(..., min_length=2, max_length=150)
    offered_salary: str = Field(..., min_length=1, max_length=100)
    target_salary: str = Field(..., min_length=1, max_length=100)
    history: list[dict[str, str]] = Field(default_factory=list)
    user_message: str = Field(..., min_length=1, max_length=5000)


class SalaryEvaluateRequest(BaseModel):
    role: str
    offered_salary: str
    target_salary: str
    history: list[dict[str, str]] = Field(..., min_length=1)


# --- 7. Virtual Workplace Meeting Simulator ---
class MeetingStartRequest(BaseModel):
    scenario: str = "Sprint Standup & Project Update"


class MeetingTurnRequest(BaseModel):
    scenario: str
    participants: list[dict[str, str]]
    history: list[dict[str, str]] = Field(default_factory=list)
    user_message: str = Field(..., min_length=1, max_length=5000)


class MeetingEvaluateRequest(BaseModel):
    scenario: str
    history: list[dict[str, str]] = Field(..., min_length=1)


# --- Shared Lab Report Response ---
class LabEvaluationResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    module: str
    overall_score: float | None = None
    scores: dict[str, float] = Field(default_factory=dict)
    speaking_metrics: SpeakingMetrics | None = None
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    suggested_answers: list[str] = Field(default_factory=list)
    summary: str = ""
    setup_message: str | None = None
    report_id: str | None = None
