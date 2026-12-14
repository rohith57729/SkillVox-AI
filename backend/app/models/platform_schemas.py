from typing import Any, Literal
from pydantic import BaseModel, Field


# --- Multilingual System (Part 5) ---
class LanguageCapability(BaseModel):
    code: str
    name: str
    region: Literal["indian", "international"]
    native_name: str
    ai_tutor_supported: bool = True
    translation_supported: bool = True
    stt_supported: bool = True
    azure_phoneme_supported: bool
    azure_locale: str | None = None
    notes: str


class LanguagePreferencesRequest(BaseModel):
    native_language: str = "English"
    target_language: str = "English"
    english_accent: Literal["en-US", "en-GB", "en-AU"] = "en-US"
    explanation_in_native: bool = True


class LanguageTutorRequest(BaseModel):
    native_language: str = "English"
    target_language: str = "English"
    mode: Literal[
        "conversation",
        "grammar_explanation",
        "translation",
        "interview",
        "roleplay",
        "vocabulary",
    ] = "conversation"
    user_message: str = Field(..., min_length=1, max_length=4000)
    history: list[dict[str, str]] = Field(default_factory=list)


class LanguageTutorResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    target_language: str
    native_language: str
    reply_in_target: str | None = None
    explanation_in_native: str | None = None
    grammar_notes: list[str] = Field(default_factory=list)
    vocabulary_items: list[dict[str, str]] = Field(default_factory=list)
    pronunciation_tip: str | None = None
    setup_message: str | None = None


# --- Speech Analytics & Recording Library (Part 2: #7, #8) ---
class SpeechAnalyticsRequest(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=12000)
    duration_seconds: float = Field(default=0.0, ge=0)
    target_duration_seconds: float | None = Field(default=None, ge=0)
    question: str | None = None


class DetectedIssueTimestamp(BaseModel):
    type: Literal["filler_word", "hedging", "repetition", "long_pause_risk"]
    phrase: str
    word_position: int
    approx_timestamp_seconds: float | None = None


class SpeechAnalyticsResponse(BaseModel):
    duration_seconds: float
    word_count: int
    sentence_count: int
    avg_sentence_length: float
    words_per_minute: float
    filler_word_count: int
    filler_words_found: list[str]
    hedging_count: int
    hedging_phrases_found: list[str]
    repeated_words: list[str]
    estimated_pause_risk: Literal["low", "moderate", "high", "unknown"]
    conciseness_score: float
    clarity_estimate: float
    structure_notes: list[str]
    detected_issues: list[DetectedIssueTimestamp] = Field(default_factory=list)


class RecordingUpdateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)


# --- Yoodli-Inspired Roleplay, Presentations & Coach (Part 2) ---
class PersonaConfig(BaseModel):
    id: str | None = None
    name: str = Field(..., min_length=1, max_length=80)
    role: str = Field(..., min_length=1, max_length=100)
    personality: str = Field(..., min_length=2, max_length=200)
    communication_style: str = "professional and inquisitive"
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    speaking_behavior: str = "asks clear follow-up questions"


class RoleplayTurnRequest(BaseModel):
    scenario: str = Field(..., min_length=2, max_length=300)
    mode: Literal["roleplay", "open_conversation", "challenging", "interview_roleplay"] = "roleplay"
    target_language: str = "English"
    company_or_context: str | None = None
    persona: PersonaConfig
    history: list[dict[str, str]] = Field(default_factory=list)
    user_message: str = Field(..., min_length=1, max_length=5000)


class RoleplayTurnResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    ai_reply: str | None = None
    follow_up_question: str | None = None
    inline_grammar_tip: str | None = None
    setup_message: str | None = None


class RoleplayEvaluateRequest(BaseModel):
    scenario: str
    mode: Literal["roleplay", "open_conversation", "challenging", "interview_roleplay"] = "roleplay"
    persona_name: str
    history: list[dict[str, str]] = Field(..., min_length=1)
    save_session: bool = True


class RoleplayEvaluateResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    scores: dict[str, float] | None = None
    strengths: list[str] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)
    pressure_handling_notes: str | None = None
    summary: str = ""
    setup_message: str | None = None
    session_id: str | None = None


class PresentationEvaluateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    transcript: str = Field(..., min_length=5, max_length=15000)
    duration_seconds: float = Field(..., ge=0)
    target_duration_seconds: float = Field(default=120.0, ge=10)
    presentation_type: Literal["public_speaking", "pitch", "classroom"] = "public_speaking"
    visual_notes: str | None = None
    save_session: bool = True


class PresentationEvaluateResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    analytics: SpeechAnalyticsResponse
    target_duration_met: bool
    duration_delta_seconds: float
    scores: dict[str, float] | None = None
    structure_feedback: list[str] = Field(default_factory=list)
    audience_questions: list[str] = Field(default_factory=list)
    engagement_tips: list[str] = Field(default_factory=list)
    setup_message: str | None = None
    session_id: str | None = None


# --- ELSA-Inspired English Learning, Study Sets & Exams (Part 3) ---
class ElsaPhoneticsRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)
    accent: Literal["en-US", "en-GB", "en-AU"] = "en-US"
    spoken_transcript: str | None = None


class ElsaPhoneticsResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    accent: str
    text: str
    phonetic_ipa: str | None = None
    syllable_breakdown: list[str] = Field(default_factory=list)
    word_stress_guide: list[str] = Field(default_factory=list)
    intonation_pattern: str | None = None
    sound_tips: list[str] = Field(default_factory=list)
    practice_drills: list[str] = Field(default_factory=list)
    word_comparison_note: str | None = None
    setup_message: str | None = None


class StudySetCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
    language: str = "English"
    items: list[dict[str, str]] = Field(default_factory=list)


class ExamEvaluateRequest(BaseModel):
    exam: Literal["IELTS", "TOEFL", "TOEIC"]
    task_type: Literal["speaking", "grammar", "vocabulary"] = "speaking"
    prompt: str = Field(..., min_length=3, max_length=2000)
    response_text: str = Field(..., min_length=1, max_length=10000)
    duration_seconds: float = Field(default=0.0, ge=0)


class ExamEvaluateResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    exam: str
    disclaimer: str = (
        "Practice evaluation only — not an official IELTS, TOEFL, or TOEIC examination score."
    )
    estimated_practice_band: str | None = None
    scores: dict[str, float] | None = None
    strengths: list[str] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)
    model_response: str | None = None
    setup_message: str | None = None


class LearningPathResponse(BaseModel):
    ai_configured: bool
    provider: str | None = None
    current_level: str
    weak_areas: list[str] = Field(default_factory=list)
    recommended_next_route: str = "/practice"
    recommended_next_title: str = "AI Speaking Practice"
    weekly_summary: str = ""
    lessons: list[dict[str, Any]] = Field(default_factory=list)
    setup_message: str | None = None
