import type { SpeakingMetrics } from "./models";

export interface RepeatedPatternItem {
  category: "grammar" | "pronunciation" | "fluency" | "filler_words" | "clarity";
  pattern: string;
  occurrences: number;
  severity: "low" | "medium" | "high";
}

export interface RecommendedExerciseItem {
  title: string;
  target_weakness: string;
  module_route: string;
  description: string;
}

export interface WeaknessReport {
  ai_configured: boolean;
  provider?: string | null;
  sessions_analyzed: number;
  average_scores: Record<string, number>;
  average_wpm: number;
  total_filler_words: number;
  repeated_mistakes: RepeatedPatternItem[];
  strengths: string[];
  weaknesses: string[];
  recommended_exercises: RecommendedExerciseItem[];
  summary: string;
  setup_message?: string | null;
  updated_at?: string | null;
}

export interface ResumeQuestionItem {
  id: string;
  question: string;
  focus_area: string;
  expected_points: string[];
}

export interface ResumePrepareResult {
  ai_configured: boolean;
  provider?: string | null;
  resume_filename: string;
  extracted_characters: number;
  candidate_profile?: {
    skills: string[];
    qualifications: string[];
    experience_summary: string;
    skill_gaps: string[];
  } | null;
  questions: ResumeQuestionItem[];
  setup_message?: string | null;
}

export interface ResumeEvaluateResult {
  ai_configured: boolean;
  provider?: string | null;
  overall_score?: number | null;
  answer_evaluations: Array<{
    question: string;
    relevance_score: number;
    clarity_score: number;
    completeness_score: number;
    communication_score: number;
    missing_points: string[];
    feedback: string;
  }>;
  weak_areas: string[];
  overall_feedback: string;
  setup_message?: string | null;
  interview_id?: string | null;
}

export interface GDParticipant {
  name: string;
  role: string;
  personality: string;
  stance: string;
}

export interface GDTurn {
  speaker: string;
  role: string;
  is_user: boolean;
  message: string;
}

export interface GDStartResult {
  ai_configured: boolean;
  topic: string;
  participants: GDParticipant[];
  turns: GDTurn[];
  setup_message?: string | null;
}

export interface GDEvaluateResult {
  ai_configured: boolean;
  user_turn_count: number;
  user_word_count: number;
  scores?: Record<string, number> | null;
  strengths: string[];
  improvements: string[];
  summary: string;
  setup_message?: string | null;
  discussion_id?: string | null;
}

export interface MetricDelta {
  metric: string;
  previous_value: number;
  current_value: number;
  delta: number;
  improvement_percent?: number | null;
  improved: boolean;
}

export interface ComparisonResult {
  has_enough_sessions: boolean;
  previous_session?: {
    session_id: string;
    created_at: string;
    question: string;
    overall_score: number;
    words_per_minute: number;
    filler_word_count: number;
  } | null;
  latest_session?: {
    session_id: string;
    created_at: string;
    question: string;
    overall_score: number;
    words_per_minute: number;
    filler_word_count: number;
  } | null;
  metric_deltas: MetricDelta[];
  improved_areas: string[];
  weak_areas: string[];
  summary: string;
  comparison_id?: string | null;
  history: Array<Record<string, unknown>>;
}

export interface DailyChallengeItem {
  id: string;
  type: "vocabulary" | "speaking" | "pronunciation" | "interview";
  difficulty: "beginner" | "intermediate" | "advanced";
  title: string;
  prompt: string;
  target_weakness: string;
  completed: boolean;
}

export interface DailyChallengesResult {
  date_key: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  streak_days: number;
  total_completed: number;
  challenges: DailyChallengeItem[];
  history: Array<Record<string, unknown>>;
  ai_configured: boolean;
  setup_message?: string | null;
}

export interface CompleteChallengeResult {
  ai_configured: boolean;
  challenge_id: string;
  score?: number | null;
  feedback: string;
  streak_days: number;
  total_completed: number;
  setup_message?: string | null;
}

export interface StarAnalysisResult {
  ai_configured: boolean;
  original_answer: string;
  overall_score?: number | null;
  sections: Record<
    string,
    {
      present: boolean;
      score: number;
      feedback: string;
    }
  >;
  missing_sections: string[];
  improved_answer?: string | null;
  suggestions: string[];
  setup_message?: string | null;
  analysis_id?: string | null;
}

export interface RegionalTranslateResult {
  ai_configured: boolean;
  source_language: string;
  source_text: string;
  natural_english?: string | null;
  structure_explanation?: string | null;
  useful_expressions: string[];
  pronunciation_guide?: string | null;
  setup_message?: string | null;
}

export interface RegionalPracticeResult {
  ai_configured: boolean;
  target_english: string;
  spoken_transcript?: string | null;
  speaking_metrics?: SpeakingMetrics | null;
  meaning_preserved_score?: number | null;
  clarity_score?: number | null;
  feedback: string[];
  setup_message?: string | null;
  session_id?: string | null;
}
