from typing import Any, Literal
from pydantic import BaseModel, Field


class ServiceStatusItem(BaseModel):
    configured: bool
    provider: str | None = None
    detail: str


class SystemStatusResponse(BaseModel):
    status: str
    environment: str
    firebase: dict[str, Any]
    services: dict[str, ServiceStatusItem]


class SpeakingMetrics(BaseModel):
    duration_seconds: float = Field(..., ge=0)
    word_count: int = Field(..., ge=0)
    words_per_minute: float = Field(..., ge=0)
    filler_word_count: int = Field(..., ge=0)
    filler_words_found: list[str] = Field(default_factory=list)
    pacing_label: Literal["too_slow", "optimal", "too_fast", "insufficient_data"]
    pacing_feedback: str


class TranscriptionResponse(BaseModel):
    configured: bool
    provider: str | None = None
    transcript: str | None = None
    duration_seconds: float | None = None
    setup_message: str | None = None


class GrammarErrorItem(BaseModel):
    original: str
    correction: str
    explanation: str


class GrammarAnalysisRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)
    question: str | None = None
    save_session: bool = False


class GrammarAnalysisResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    original_text: str
    corrected_text: str | None = None
    errors: list[GrammarErrorItem] = Field(default_factory=list)
    vocabulary_suggestions: list[str] = Field(default_factory=list)
    grammar_score: float | None = Field(default=None, ge=0, le=100)
    feedback: list[str] = Field(default_factory=list)
    setup_message: str | None = None
    session_id: str | None = None


class CommunicationScores(BaseModel):
    grammar: float = Field(..., ge=0, le=100)
    vocabulary: float = Field(..., ge=0, le=100)
    fluency: float = Field(..., ge=0, le=100)
    clarity: float = Field(..., ge=0, le=100)
    relevance: float = Field(..., ge=0, le=100)
    overall: float = Field(..., ge=0, le=100)


class CommunicationAnalysisRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)
    transcript: str = Field(..., min_length=1, max_length=10000)
    duration_seconds: float = Field(default=0.0, ge=0)
    audio_storage_path: str | None = None
    save_session: bool = True


class CommunicationAnalysisResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    speaking_metrics: SpeakingMetrics
    scores: CommunicationScores | None = None
    corrected_text: str | None = None
    grammar_errors: list[GrammarErrorItem] = Field(default_factory=list)
    vocabulary_suggestions: list[str] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    setup_message: str | None = None
    session_id: str | None = None


class PronunciationResponse(BaseModel):
    pronunciation_service_configured: bool
    assessment_mode: Literal["azure_phoneme_assessment", "transcript_comparison_only", "unconfigured"]
    provider: str | None = None
    expected_text: str
    recognized_text: str | None = None
    accuracy_score: float | None = Field(default=None, ge=0, le=100)
    fluency_score: float | None = Field(default=None, ge=0, le=100)
    completeness_score: float | None = Field(default=None, ge=0, le=100)
    prosody_score: float | None = Field(default=None, ge=0, le=100)
    word_match_ratio: float | None = Field(default=None, ge=0, le=100)
    feedback: list[str] = Field(default_factory=list)
    setup_message: str | None = None


class InterviewQuestionItem(BaseModel):
    id: str
    category: Literal["technical", "hr", "general"]
    question: str
    focus_area: str


class InterviewQuestionsResponse(BaseModel):
    category: str
    questions: list[InterviewQuestionItem]


class InterviewEvaluateRequest(BaseModel):
    category: Literal["technical", "hr", "general"]
    question: str = Field(..., min_length=1, max_length=2000)
    answer_transcript: str = Field(..., min_length=1, max_length=10000)
    duration_seconds: float = Field(default=0.0, ge=0)
    save_session: bool = True


class InterviewEvaluateResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    speaking_metrics: SpeakingMetrics
    scores: CommunicationScores | None = None
    strengths: list[str] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)
    sample_better_answer: str | None = None
    setup_message: str | None = None
    interview_id: str | None = None


class UserProfileUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    education: str | None = Field(default=None, max_length=200)
    careerGoal: str | None = Field(default=None, max_length=200)
    skillLevel: Literal["beginner", "intermediate", "advanced"] | None = None
    photoUrl: str | None = Field(default=None, max_length=500)
