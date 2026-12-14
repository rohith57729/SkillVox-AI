import { auth } from "../config/firebase";
import type { SpeakingMetrics } from "../types/models";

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

export interface LabReportData {
  ai_configured: boolean;
  module: string;
  overall_score?: number | null;
  scores: Record<string, number>;
  speaking_metrics?: SpeakingMetrics | null;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  suggested_answers: string[];
  summary: string;
  setup_message?: string | null;
  report_id?: string | null;
}

export interface HeatmapDimensionData {
  dimension: string;
  score: number;
  status: "strong" | "developing" | "needs_attention" | "no_data";
  trend_delta: number;
  detail: string;
}

export interface DigitalTwinData {
  ai_configured: boolean;
  privacy_note: string;
  sessions_analyzed: number;
  vocabulary_level: string;
  average_wpm: number;
  filler_word_average: number;
  repeated_mistakes: string[];
  strengths: string[];
  weaknesses: string[];
  recommended_activities: Array<{ title: string; route: string; reason: string }>;
  personalized_coach_directive: string;
  heatmap: HeatmapDimensionData[];
  session_history_points: Array<{ label: string; overall: number; grammar: number; fluency: number }>;
  setup_message?: string | null;
}

// 1. AI Debate Arena
export async function fetchDebateTopics(): Promise<Record<string, string[]>> {
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/debate/topics`);
  const data = await parseJson<{ categories: Record<string, string[]> }>(resp);
  return data.categories;
}

export async function startDebate(payload: {
  category: string;
  topic?: string;
  user_stance: "for" | "against";
}): Promise<{
  ai_configured: boolean;
  topic: string;
  ai_rebuttal?: string;
  follow_up_question?: string;
  setup_message?: string;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/debate/start`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function sendDebateTurn(payload: {
  topic: string;
  user_stance: "for" | "against";
  history: Array<{ speaker: string; message: string }>;
  user_argument: string;
}): Promise<{
  ai_configured: boolean;
  ai_rebuttal?: string;
  follow_up_question?: string;
  setup_message?: string;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/debate/turn`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function evaluateDebate(payload: {
  topic: string;
  user_stance: "for" | "against";
  history: Array<{ speaker: string; message: string }>;
}): Promise<LabReportData> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/debate/evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

// 2. 60-Second Impromptu
export async function fetchImpromptuTopic(): Promise<{
  topic: string;
  tip: string;
  ai_generated: boolean;
}> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/impromptu/topic`, { headers });
  return parseJson(resp);
}

export async function evaluateImpromptu60s(payload: {
  topic: string;
  transcript: string;
  duration_seconds: number;
}): Promise<LabReportData> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/impromptu/evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

// 3. Active Listening
export async function generateListeningExercise(
  difficulty: "beginner" | "intermediate" | "advanced",
  context: string
): Promise<{
  ai_configured: boolean;
  title?: string;
  passage?: string;
  mcqs?: Array<{ question: string; options: string[]; correct_index: number }>;
  spoken_question?: string;
  setup_message?: string;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/listening/generate`, {
    method: "POST",
    headers,
    body: JSON.stringify({ difficulty, context }),
  });
  return parseJson(resp);
}

export async function evaluateListening(payload: {
  difficulty: "beginner" | "intermediate" | "advanced";
  passage: string;
  mcq_answers: Array<{ selected_index: number; correct_index: number }>;
  spoken_question: string;
  spoken_user_answer: string;
}): Promise<LabReportData> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/listening/evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

// 4. AI Viva
export async function sendVivaTurn(payload: {
  project_title: string;
  subject: string;
  history: Array<{ speaker: string; message: string }>;
  user_answer: string;
}): Promise<{
  ai_configured: boolean;
  examiner_comment?: string;
  next_question?: string;
  setup_message?: string;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/viva/turn`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function evaluateViva(payload: {
  project_title: string;
  subject: string;
  history: Array<{ speaker: string; message: string }>;
}): Promise<LabReportData> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/viva/evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

// 5 & 8. Digital Twin & Weakness Heatmap
export async function fetchDigitalTwin(refresh = false): Promise<DigitalTwinData> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/digital-twin?refresh=${refresh}`, {
    headers,
  });
  return parseJson(resp);
}

// 6. Salary Negotiation
export async function sendSalaryTurn(payload: {
  role: string;
  offered_salary: string;
  target_salary: string;
  history: Array<{ speaker: string; message: string }>;
  user_message: string;
}): Promise<{
  ai_configured: boolean;
  recruiter_reply?: string;
  negotiation_hint?: string;
  setup_message?: string;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/salary/turn`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function evaluateSalary(payload: {
  role: string;
  offered_salary: string;
  target_salary: string;
  history: Array<{ speaker: string; message: string }>;
}): Promise<LabReportData> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/salary/evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

// 7. Virtual Workplace Meeting
export async function startWorkplaceMeeting(scenario: string): Promise<{
  ai_configured: boolean;
  scenario: string;
  participants: Array<{ name: string; role: string; focus: string }>;
  turns?: Array<{ speaker: string; role: string; message: string }>;
  setup_message?: string;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/meeting/start`, {
    method: "POST",
    headers,
    body: JSON.stringify({ scenario }),
  });
  return parseJson(resp);
}

export async function sendMeetingTurn(payload: {
  scenario: string;
  participants: Array<{ name: string; role: string; focus: string }>;
  history: Array<{ speaker: string; role?: string; message: string }>;
  user_message: string;
}): Promise<{
  ai_configured: boolean;
  new_turns?: Array<{ speaker: string; role: string; message: string }>;
  setup_message?: string;
}> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/meeting/turn`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function evaluateMeeting(payload: {
  scenario: string;
  history: Array<{ speaker: string; message: string }>;
}): Promise<LabReportData> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/meeting/evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

// Lab Reports History
export async function fetchLabReports(module = "all") {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/reports?module=${module}`, { headers });
  return parseJson<{ reports: Array<Record<string, unknown>> }>(resp);
}

export async function deleteLabReport(reportId: string) {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/lab/reports/${reportId}`, {
    method: "DELETE",
    headers,
  });
  return parseJson(resp);
}
