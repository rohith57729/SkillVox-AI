import type { Timestamp } from "firebase/firestore";

export type SkillLevel = "beginner" | "intermediate" | "advanced";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  education: string;
  careerGoal: string;
  skillLevel: SkillLevel;
  photoUrl?: string | null;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface UserProgress {
  userId: string;
  grammarScore: number;
  fluencyScore: number;
  vocabularyScore: number;
  clarityScore: number;
  overallScore: number;
  completedSessions: number;
  updatedAt?: Timestamp | Date | null;
}

export interface CommunicationScores {
  grammar: number;
  vocabulary: number;
  fluency: number;
  clarity: number;
  relevance: number;
  overall: number;
}

export interface SpeakingMetrics {
  duration_seconds: number;
  word_count: number;
  words_per_minute: number;
  filler_word_count: number;
  filler_words_found: string[];
  pacing_label: "too_slow" | "optimal" | "too_fast" | "insufficient_data";
  pacing_feedback: string;
}

export interface GrammarErrorItem {
  original: string;
  correction: string;
  explanation: string;
}

export interface PracticeSession {
  sessionId: string;
  userId: string;
  type: "communication" | "pronunciation" | "grammar";
  question: string;
  transcribedText: string;
  audioStoragePath?: string | null;
  durationSeconds?: number;
  speakingMetrics?: SpeakingMetrics;
  scores?: Partial<CommunicationScores> & {
    accuracy?: number;
  };
  feedback?: Record<string, unknown>;
  createdAt?: Timestamp | Date | null;
}

export interface InterviewSession {
  interviewId: string;
  userId: string;
  category: "technical" | "hr" | "general";
  questions: string[];
  answers: Array<{
    question: string;
    transcript: string;
    durationSeconds?: number;
  }>;
  feedback: {
    strengths?: string[];
    improvements?: string[];
    sampleBetterAnswer?: string;
  };
  overallScore: number;
  createdAt?: Timestamp | Date | null;
}

export interface TranscriptionResult {
  configured: boolean;
  provider?: string | null;
  transcript?: string | null;
  duration_seconds?: number | null;
  setup_message?: string | null;
}

export interface GrammarAnalysisResult {
  ai_configured: boolean;
  provider?: string | null;
  original_text: string;
  corrected_text?: string | null;
  errors: GrammarErrorItem[];
  vocabulary_suggestions: string[];
  grammar_score?: number | null;
  feedback: string[];
  setup_message?: string | null;
  session_id?: string | null;
}

export interface CommunicationAnalysisResult {
  ai_configured: boolean;
  provider?: string | null;
  speaking_metrics: SpeakingMetrics;
  scores?: CommunicationScores | null;
  corrected_text?: string | null;
  grammar_errors: GrammarErrorItem[];
  vocabulary_suggestions: string[];
  strengths: string[];
  recommendations: string[];
  setup_message?: string | null;
  session_id?: string | null;
}

export interface PronunciationResult {
  pronunciation_service_configured: boolean;
  assessment_mode: "azure_phoneme_assessment" | "transcript_comparison_only" | "unconfigured";
  provider?: string | null;
  expected_text: string;
  recognized_text?: string | null;
  accuracy_score?: number | null;
  fluency_score?: number | null;
  completeness_score?: number | null;
  prosody_score?: number | null;
  word_match_ratio?: number | null;
  feedback: string[];
  setup_message?: string | null;
}

export interface InterviewQuestionItem {
  id: string;
  category: "technical" | "hr" | "general";
  question: string;
  focus_area: string;
}

export interface InterviewEvaluationResult {
  ai_configured: boolean;
  provider?: string | null;
  speaking_metrics: SpeakingMetrics;
  scores?: CommunicationScores | null;
  strengths: string[];
  improvements: string[];
  sample_better_answer?: string | null;
  setup_message?: string | null;
  interview_id?: string | null;
}

export interface BackendSystemStatus {
  status: string;
  environment: string;
  firebase: {
    configured: boolean;
    project_id_set: boolean;
    detail: string;
  };
  services: Record<
    string,
    {
      configured: boolean;
      provider?: string | null;
      detail: string;
    }
  >;
}
