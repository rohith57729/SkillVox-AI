from typing import Any, Literal
from pydantic import BaseModel, Field

from app.models.schemas import SpeakingMetrics


# --- Module 1: AI Communication Weakness Detector ---
class RepeatedPatternItem(BaseModel):
    category: Literal["grammar", "pronunciation", "fluency", "filler_words", "clarity"]
    pattern: str
    occurrences: int
    severity: Literal["low", "medium", "high"]


class RecommendedExerciseItem(BaseModel):
    title: str
    target_weakness: str
    module_route: str
    description: str


class WeaknessReportResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    sessions_analyzed: int
    average_scores: dict[str, float] = Field(default_factory=dict)
    average_wpm: float = 0.0
    total_filler_words: int = 0
    repeated_mistakes: list[RepeatedPatternItem] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    recommended_exercises: list[RecommendedExerciseItem] = Field(default_factory=list)
    summary: str = ""
    setup_message: str | None = None
    updated_at: str | None = None


# --- Module 2: Resume & Job Description-Based Interview Simulator ---
class ResumeQuestionItem(BaseModel):
    id: str
    question: str
    focus_area: str
    expected_points: list[str] = Field(default_factory=list)


class ResumeProfileExtracted(BaseModel):
    skills: list[str] = Field(default_factory=list)
    qualifications: list[str] = Field(default_factory=list)
    experience_summary: str = ""
    skill_gaps: list[str] = Field(default_factory=list)


class ResumePrepareResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    resume_filename: str
    extracted_characters: int
    candidate_profile: ResumeProfileExtracted | None = None
    questions: list[ResumeQuestionItem] = Field(default_factory=list)
    setup_message: str | None = None


class ResumeAnswerInput(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)
    answer_transcript: str = Field(..., min_length=1, max_length=10000)
    duration_seconds: float = Field(default=0.0, ge=0)
    expected_points: list[str] = Field(default_factory=list)


class ResumeAnswerFeedback(BaseModel):
    question: str
    relevance_score: float = Field(..., ge=0, le=100)
    clarity_score: float = Field(..., ge=0, le=100)
    completeness_score: float = Field(..., ge=0, le=100)
    communication_score: float = Field(..., ge=0, le=100)
    missing_points: list[str] = Field(default_factory=list)
    feedback: str


class ResumeEvaluateRequest(BaseModel):
    job_description: str = Field(..., min_length=10, max_length=15000)
    resume_skills: list[str] = Field(default_factory=list)
    answers: list[ResumeAnswerInput] = Field(..., min_length=1)
    save_session: bool = True


class ResumeEvaluateResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    overall_score: float | None = None
    answer_evaluations: list[ResumeAnswerFeedback] = Field(default_factory=list)
    weak_areas: list[str] = Field(default_factory=list)
    overall_feedback: str = ""
    setup_message: str | None = None
    interview_id: str | None = None


# --- Module 3: AI Group Discussion Simulator ---
class GDParticipant(BaseModel):
    name: str
    role: str
    personality: str
    stance: str


class GDTurn(BaseModel):
    speaker: str
    role: str
    is_user: bool = False
    message: str


class GDStartRequest(BaseModel):
    topic: str | None = None
    user_stance: str = "balanced"


class GDStartResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    topic: str
    participants: list[GDParticipant]
    turns: list[GDTurn]
    setup_message: str | None = None


class GDRespondRequest(BaseModel):
    topic: str = Field(..., min_length=3, max_length=500)
    participants: list[GDParticipant]
    history: list[GDTurn]
    user_message: str = Field(..., min_length=1, max_length=4000)


class GDRespondResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    new_turns: list[GDTurn]
    setup_message: str | None = None


class GDEvaluateRequest(BaseModel):
    topic: str = Field(..., min_length=3, max_length=500)
    history: list[GDTurn] = Field(..., min_length=1)
    save_session: bool = True


class GDEvaluateResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    user_turn_count: int
    user_word_count: int
    scores: dict[str, float] | None = None
    strengths: list[str] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)
    summary: str = ""
    setup_message: str | None = None
    discussion_id: str | None = None


# --- Module 4: Before-and-After Communication Comparison ---
class MetricDelta(BaseModel):
    metric: str
    previous_value: float
    current_value: float
    delta: float
    improvement_percent: float | None = None
    improved: bool


class SessionSnapshot(BaseModel):
    session_id: str
    created_at: str
    question: str
    overall_score: float
    words_per_minute: float
    filler_word_count: int


class ComparisonResponse(BaseModel):
    has_enough_sessions: bool
    previous_session: SessionSnapshot | None = None
    latest_session: SessionSnapshot | None = None
    metric_deltas: list[MetricDelta] = Field(default_factory=list)
    improved_areas: list[str] = Field(default_factory=list)
    weak_areas: list[str] = Field(default_factory=list)
    summary: str = ""
    comparison_id: str | None = None
    history: list[dict[str, Any]] = Field(default_factory=list)


# --- Module 5: Adaptive Daily Communication Challenges ---
class DailyChallengeItem(BaseModel):
    id: str
    type: Literal["vocabulary", "speaking", "pronunciation", "interview"]
    difficulty: Literal["beginner", "intermediate", "advanced"]
    title: str
    prompt: str
    target_weakness: str
    completed: bool = False


class DailyChallengesResponse(BaseModel):
    date_key: str
    difficulty: Literal["beginner", "intermediate", "advanced"]
    streak_days: int
    total_completed: int
    challenges: list[DailyChallengeItem]
    history: list[dict[str, Any]] = Field(default_factory=list)
    ai_configured: bool = False
    setup_message: str | None = None


class CompleteChallengeRequest(BaseModel):
    challenge_id: str
    challenge_type: Literal["vocabulary", "speaking", "pronunciation", "interview"]
    prompt: str
    response_text: str = Field(..., min_length=1, max_length=6000)
    duration_seconds: float = Field(default=0.0, ge=0)


class CompleteChallengeResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    challenge_id: str
    score: float | None = None
    feedback: str = ""
    streak_days: int
    total_completed: int
    setup_message: str | None = None


# --- Module 6: AI Answer Structure Analyzer (STAR) ---
class StarSectionEvaluation(BaseModel):
    present: bool
    score: float = Field(..., ge=0, le=100)
    feedback: str


class StarAnalysisRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=1000)
    answer_text: str = Field(..., min_length=5, max_length=10000)
    save_session: bool = True


class StarAnalysisResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    original_answer: str
    overall_score: float | None = None
    sections: dict[str, StarSectionEvaluation] = Field(default_factory=dict)
    missing_sections: list[str] = Field(default_factory=list)
    improved_answer: str | None = None
    suggestions: list[str] = Field(default_factory=list)
    setup_message: str | None = None
    analysis_id: str | None = None


# --- Module 7: Regional Language-to-English Communication Coach ---
class RegionalTranslateRequest(BaseModel):
    source_language: str = Field(..., min_length=2, max_length=60)
    source_text: str = Field(..., min_length=1, max_length=3000)
    context: str = "professional communication"


class RegionalTranslateResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    source_language: str
    source_text: str
    natural_english: str | None = None
    structure_explanation: str | None = None
    useful_expressions: list[str] = Field(default_factory=list)
    pronunciation_guide: str | None = None
    setup_message: str | None = None


class RegionalPracticeEvaluateResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    target_english: str
    spoken_transcript: str | None = None
    speaking_metrics: SpeakingMetrics | None = None
    meaning_preserved_score: float | None = None
    clarity_score: float | None = None
    feedback: list[str] = Field(default_factory=list)
    setup_message: str | None = None
    session_id: str | None = None
