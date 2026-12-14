import { auth } from "../config/firebase";

const API_BASE_URL = (import.meta.env.VITE_AI_BACKEND_URL || "http://localhost:8000").replace(
  /\/$/,
  ""
);

async function authHeaders(json = true): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error("You must be signed in.");
  const token = await user.getIdToken();
  return json
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { Authorization: `Bearer ${token}` };
}

async function parseJson<T>(resp: Response): Promise<T> {
  if (!resp.ok) {
    let detail = `Request failed (${resp.status})`;
    try {
      const data = (await resp.json()) as { detail?: string };
      if (data.detail) detail = data.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return (await resp.json()) as T;
}

export interface LanguageCapabilityItem {
  code: string;
  name: string;
  region: "indian" | "international";
  native_name: string;
  ai_tutor_supported: boolean;
  translation_supported: boolean;
  stt_supported: boolean;
  azure_phoneme_supported: boolean;
  phoneme_assessment_ready?: boolean;
  azure_locale?: string | null;
  notes: string;
}

export interface PersonaItem {
  id?: string;
  name: string;
  role: string;
  personality: string;
  communication_style: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  speaking_behavior: string;
}

export interface SpeechAnalyticsData {
  duration_seconds: number;
  word_count: number;
  sentence_count: number;
  avg_sentence_length: number;
  words_per_minute: number;
  filler_word_count: number;
  filler_words_found: string[];
  hedging_count: number;
  hedging_phrases_found: string[];
  repeated_words: string[];
  estimated_pause_risk: string;
  conciseness_score: number;
  clarity_estimate: number;
  structure_notes: string[];
  detected_issues: Array<{
    type: string;
    phrase: string;
    word_position: number;
    approx_timestamp_seconds?: number | null;
  }>;
}

export async function fetchLanguageCapabilities(): Promise<LanguageCapabilityItem[]> {
  const resp = await fetch(`${API_BASE_URL}/api/v1/languages/capabilities`);
  const data = await parseJson<{ languages: LanguageCapabilityItem[] }>(resp);
  return data.languages;
}

export async function saveLanguagePreferences(payload: {
  native_language: string;
  target_language: string;
  english_accent: "en-US" | "en-GB" | "en-AU";
  explanation_in_native: boolean;
}) {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/languages/preferences`, {
    method: "PUT",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function runBilingualTutor(payload: {
  native_language: string;
  target_language: string;
  mode: string;
  user_message: string;
  history: Array<{ role: string; content: string }>;
}): Promise<{
  ai_configured: boolean;
  target_language: string;
  native_language: string;
  reply_in_target?: string | null;
  explanation_in_native?: string | null;
  grammar_notes: string[];
  vocabulary_items: Array<{ word: string; meaning: string; example: string }>;
  pronunciation_tip?: string | null;
  setup_message?: string | null;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/languages/tutor`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function fetchSpeechAnalytics(payload: {
  transcript: string;
  duration_seconds: number;
  target_duration_seconds?: number;
}): Promise<SpeechAnalyticsData> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/analytics/speech`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson<SpeechAnalyticsData>(resp);
}

export async function fetchRecordings(search = "", sessionType = "all") {
  const headers = await authHeaders(false);
  const q = new URLSearchParams({ search, session_type: sessionType });
  const resp = await fetch(`${API_BASE_URL}/api/v1/recordings?${q.toString()}`, { headers });
  return parseJson<{ recordings: Array<Record<string, unknown>> }>(resp);
}

export async function renameRecording(sessionId: string, title: string) {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/recordings/${sessionId}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ title }),
  });
  return parseJson(resp);
}

export async function deleteRecording(sessionId: string) {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/recordings/${sessionId}`, {
    method: "DELETE",
    headers,
  });
  return parseJson(resp);
}

export async function fetchPersonas(): Promise<{ builtin: PersonaItem[]; custom: PersonaItem[] }> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/roleplay/personas`, { headers });
  return parseJson(resp);
}

export async function createCustomPersona(persona: PersonaItem): Promise<PersonaItem> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/roleplay/personas`, {
    method: "POST",
    headers,
    body: JSON.stringify(persona),
  });
  return parseJson(resp);
}

export async function sendRoleplayTurn(payload: {
  scenario: string;
  mode: string;
  target_language: string;
  company_or_context?: string;
  persona: PersonaItem;
  history: Array<{ speaker: string; message: string }>;
  user_message: string;
}): Promise<{
  ai_configured: boolean;
  ai_reply?: string | null;
  follow_up_question?: string | null;
  inline_grammar_tip?: string | null;
  setup_message?: string | null;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/roleplay/turn`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function evaluateRoleplay(payload: {
  scenario: string;
  mode: string;
  persona_name: string;
  history: Array<{ speaker: string; message: string }>;
}): Promise<{
  ai_configured: boolean;
  scores?: Record<string, number> | null;
  strengths: string[];
  improvements: string[];
  pressure_handling_notes?: string | null;
  summary: string;
  setup_message?: string | null;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/roleplay/evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...payload, save_session: true }),
  });
  return parseJson(resp);
}

export async function evaluatePresentation(payload: {
  title: string;
  transcript: string;
  duration_seconds: number;
  target_duration_seconds: number;
  presentation_type: "public_speaking" | "pitch" | "classroom";
  visual_notes?: string;
}): Promise<{
  ai_configured: boolean;
  analytics: SpeechAnalyticsData;
  target_duration_met: boolean;
  duration_delta_seconds: number;
  scores?: Record<string, number> | null;
  structure_feedback: string[];
  audience_questions: string[];
  engagement_tips: string[];
  setup_message?: string | null;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/roleplay/presentation-evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...payload, save_session: true }),
  });
  return parseJson(resp);
}

export async function fetchLearningPath(): Promise<{
  ai_configured: boolean;
  current_level: string;
  weak_areas: string[];
  recommended_next_route: string;
  recommended_next_title: string;
  weekly_summary: string;
  lessons: Array<{ id: string; title: string; module_route: string; difficulty: string; reason: string }>;
  setup_message?: string | null;
}> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/coach/learning-path`, { headers });
  return parseJson(resp);
}

export async function analyzeElsaPhonetics(payload: {
  text: string;
  accent: "en-US" | "en-GB" | "en-AU";
  spoken_transcript?: string;
}): Promise<{
  ai_configured: boolean;
  accent: string;
  text: string;
  phonetic_ipa?: string | null;
  syllable_breakdown: string[];
  word_stress_guide: string[];
  intonation_pattern?: string | null;
  sound_tips: string[];
  practice_drills: string[];
  word_comparison_note?: string | null;
  setup_message?: string | null;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/elsa/phonetics`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function fetchDailyVocabulary(topic: string, level: string): Promise<{
  ai_configured: boolean;
  daily_words: Array<{
    word: string;
    part_of_speech: string;
    meaning: string;
    synonyms: string[];
    workplace_example: string;
  }>;
  setup_message?: string | null;
}> {
  const headers = await authHeaders(false);
  const q = new URLSearchParams({ topic, level });
  const resp = await fetch(`${API_BASE_URL}/api/v1/elsa/vocabulary?${q.toString()}`, { headers });
  return parseJson(resp);
}

export async function fetchStudySets() {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/study-sets`, { headers });
  return parseJson<{ study_sets: Array<Record<string, unknown>> }>(resp);
}

export async function createStudySet(payload: {
  title: string;
  language: string;
  items: Array<{ term: string; meaning: string; example: string }>;
}) {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/study-sets`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function deleteStudySet(setId: string) {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/study-sets/${setId}`, {
    method: "DELETE",
    headers,
  });
  return parseJson(resp);
}

export async function fetchExamPrompts(exam: string, taskType: string) {
  const headers = await authHeaders(false);
  const q = new URLSearchParams({ exam, task_type: taskType });
  const resp = await fetch(`${API_BASE_URL}/api/v1/elsa/exam-prompts?${q.toString()}`, { headers });
  return parseJson<{
    ai_configured: boolean;
    prompts: Array<{ id: string; part: string; prompt: string; tips: string }>;
    setup_message?: string | null;
  }>(resp);
}

export async function evaluateExamAttempt(payload: {
  exam: "IELTS" | "TOEFL" | "TOEIC";
  task_type: "speaking" | "grammar" | "vocabulary";
  prompt: string;
  response_text: string;
  duration_seconds: number;
}): Promise<{
  ai_configured: boolean;
  exam: string;
  disclaimer: string;
  estimated_practice_band?: string | null;
  scores?: Record<string, number> | null;
  strengths: string[];
  improvements: string[];
  model_response?: string | null;
  setup_message?: string | null;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/elsa/exam-evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}
