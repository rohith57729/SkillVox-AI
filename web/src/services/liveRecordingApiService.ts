import { auth } from "../config/firebase";

const API_BASE_URL = (import.meta.env.VITE_AI_BACKEND_URL || "http://localhost:8000").replace(
  /\/$/,
  ""
);

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in first.");
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

async function parseJson<T>(resp: Response): Promise<T> {
  if (!resp.ok) {
    let detail = `Request failed (${resp.status})`;
    try {
      const body = (await resp.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Ignore parse error
    }
    throw new Error(detail);
  }
  return (await resp.json()) as T;
}

export type LiveTopicCategory = "interviews" | "presentations" | "debates" | "general";

export interface LiveDeltaItem {
  metric: string;
  previous_value: number;
  current_value: number;
  delta: number;
  improvement_percent: number | null;
  improved: boolean;
}

export interface LiveBeforeAfter {
  has_enough_sessions: boolean;
  total_recordings: number;
  previous_topic?: string;
  current_topic?: string;
  summary: string;
  metric_deltas: LiveDeltaItem[];
}

export interface LiveAnalysisResult {
  session_id?: string;
  ai_configured: boolean;
  provider?: string | null;
  stt_provider?: string | null;
  setup_message?: string | null;
  topic_category: string;
  topic: string;
  transcript: string;
  speaking_metrics: {
    duration_seconds: number;
    word_count: number;
    words_per_minute: number;
    filler_word_count: number;
    filler_words_found: string[];
    pacing_feedback: string;
  };
  speech_analytics: {
    filler_word_count: number;
    filler_words_found: string[];
    hedging_count: number;
    hedging_phrases_found: string[];
    repeated_words: string[];
    conciseness_score: number;
    clarity_estimate: number;
  };
  pronunciation: {
    configured: boolean;
    mode: string;
    accuracy_score: number | null;
    fluency_score: number | null;
    prosody_score: number | null;
    completeness_score: number | null;
    word_match_ratio: number | null;
    feedback: string[];
    setup_message: string | null;
  };
  scores: {
    grammar: number;
    vocabulary: number;
    fluency: number;
    clarity: number;
    relevance: number;
    overall: number;
  } | null;
  corrected_text: string | null;
  grammar_errors: Array<{
    original: string;
    correction: string;
    explanation: string;
  }>;
  vocabulary_suggestions: string[];
  pronunciation_tips: string[];
  strengths: string[];
  recommendations: string[];
  performance_summary: string | null;
  before_after?: LiveBeforeAfter;
}

export async function fetchLiveRecordingTopics(): Promise<{
  categories: Record<LiveTopicCategory, string[]>;
}> {
  const resp = await fetch(`${API_BASE_URL}/api/v1/live-recording/topics`);
  return parseJson(resp);
}

export async function analyzeLiveRecordingSession(payload: {
  topicCategory: LiveTopicCategory;
  topic: string;
  transcript: string;
  durationSeconds: number;
  audioBlob?: Blob | null;
  audioStoragePath?: string | null;
  audioUrl?: string | null;
}): Promise<LiveAnalysisResult> {
  const headers = await getAuthHeaders();
  const form = new FormData();
  form.append("topic_category", payload.topicCategory);
  form.append("topic", payload.topic);
  form.append("transcript", payload.transcript);
  form.append("duration_seconds", String(payload.durationSeconds));
  form.append("save_session", "true");
  if (payload.audioStoragePath) {
    form.append("audio_storage_path", payload.audioStoragePath);
  }
  if (payload.audioUrl) {
    form.append("audio_url", payload.audioUrl);
  }
  if (payload.audioBlob) {
    form.append("audio", payload.audioBlob, "live_recording.webm");
  }

  const resp = await fetch(`${API_BASE_URL}/api/v1/live-recording/analyze`, {
    method: "POST",
    headers,
    body: form,
  });
  return parseJson<LiveAnalysisResult>(resp);
}

export async function fetchLiveRecordingHistory(): Promise<{
  recordings: Array<Record<string, unknown>>;
  before_after: LiveBeforeAfter;
}> {
  const headers = await getAuthHeaders();
  const resp = await fetch(`${API_BASE_URL}/api/v1/live-recording/history`, { headers });
  return parseJson(resp);
}

export async function deleteLiveRecordingSession(sessionId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const resp = await fetch(
    `${API_BASE_URL}/api/v1/live-recording/${encodeURIComponent(sessionId)}`,
    {
      method: "DELETE",
      headers,
    }
  );
  await parseJson(resp);
}
