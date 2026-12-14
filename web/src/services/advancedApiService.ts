import { auth } from "../config/firebase";
import type {
  ComparisonResult,
  CompleteChallengeResult,
  DailyChallengesResult,
  GDEvaluateResult,
  GDParticipant,
  GDStartResult,
  GDTurn,
  RegionalPracticeResult,
  RegionalTranslateResult,
  ResumeEvaluateResult,
  ResumePrepareResult,
  StarAnalysisResult,
  WeaknessReport,
} from "../types/advancedModels";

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
      // ignore non-json
    }
    throw new Error(detail);
  }
  return (await resp.json()) as T;
}

// Module 1: Weakness Detector
export async function fetchWeaknessReport(refresh = false): Promise<WeaknessReport> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/weakness/me?refresh=${refresh}`, {
    headers,
  });
  return parseJson<WeaknessReport>(resp);
}

// Module 2: Resume & JD Interview Simulator
export async function prepareResumeInterview(
  resumeFile: File,
  jobDescription: string
): Promise<ResumePrepareResult> {
  const headers = await authHeaders(false);
  const form = new FormData();
  form.append("resume", resumeFile);
  form.append("job_description", jobDescription);

  const resp = await fetch(`${API_BASE_URL}/api/v1/resume-interview/prepare`, {
    method: "POST",
    headers,
    body: form,
  });
  return parseJson<ResumePrepareResult>(resp);
}

export async function evaluateResumeInterview(payload: {
  job_description: string;
  resume_skills: string[];
  answers: Array<{
    question: string;
    answer_transcript: string;
    duration_seconds: number;
    expected_points: string[];
  }>;
}): Promise<ResumeEvaluateResult> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/resume-interview/evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...payload, save_session: true }),
  });
  return parseJson<ResumeEvaluateResult>(resp);
}

export async function fetchResumeInterviewHistory(): Promise<Array<Record<string, unknown>>> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/resume-interview/history`, { headers });
  const data = await parseJson<{ items: Array<Record<string, unknown>> }>(resp);
  return data.items;
}

// Module 3: Group Discussion Simulator
export async function fetchGDTopics(): Promise<string[]> {
  const resp = await fetch(`${API_BASE_URL}/api/v1/group-discussion/topics`);
  const data = await parseJson<{ topics: string[] }>(resp);
  return data.topics;
}

export async function startGroupDiscussion(
  topic: string,
  userStance: string
): Promise<GDStartResult> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/group-discussion/start`, {
    method: "POST",
    headers,
    body: JSON.stringify({ topic, user_stance: userStance }),
  });
  return parseJson<GDStartResult>(resp);
}

export async function respondInGroupDiscussion(payload: {
  topic: string;
  participants: GDParticipant[];
  history: GDTurn[];
  user_message: string;
}): Promise<{ ai_configured: boolean; new_turns: GDTurn[]; setup_message?: string | null }> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/group-discussion/respond`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(resp);
}

export async function evaluateGroupDiscussion(payload: {
  topic: string;
  history: GDTurn[];
}): Promise<GDEvaluateResult> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/group-discussion/evaluate`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...payload, save_session: true }),
  });
  return parseJson<GDEvaluateResult>(resp);
}

export async function fetchGDHistory(): Promise<Array<Record<string, unknown>>> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/group-discussion/history`, { headers });
  const data = await parseJson<{ items: Array<Record<string, unknown>> }>(resp);
  return data.items;
}

// Module 4: Before-and-After Comparison
export async function fetchComparison(params?: {
  previousSessionId?: string;
  latestSessionId?: string;
  saveSnapshot?: boolean;
}): Promise<ComparisonResult> {
  const headers = await authHeaders(false);
  const q = new URLSearchParams();
  if (params?.previousSessionId) q.set("previous_session_id", params.previousSessionId);
  if (params?.latestSessionId) q.set("latest_session_id", params.latestSessionId);
  if (params?.saveSnapshot) q.set("save_snapshot", "true");
  const resp = await fetch(`${API_BASE_URL}/api/v1/comparison/me?${q.toString()}`, {
    headers,
  });
  return parseJson<ComparisonResult>(resp);
}

// Module 5: Adaptive Daily Challenges
export async function fetchDailyChallenges(refresh = false): Promise<DailyChallengesResult> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/challenges/daily?refresh=${refresh}`, {
    headers,
  });
  return parseJson<DailyChallengesResult>(resp);
}

export async function submitDailyChallenge(payload: {
  challenge_id: string;
  challenge_type: "vocabulary" | "speaking" | "pronunciation" | "interview";
  prompt: string;
  response_text: string;
  duration_seconds: number;
}): Promise<CompleteChallengeResult> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/challenges/complete`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson<CompleteChallengeResult>(resp);
}

// Module 6: STAR Answer Structure Analyzer
export async function analyzeStarAnswer(payload: {
  question: string;
  answer_text: string;
}): Promise<StarAnalysisResult> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/star/analyze`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...payload, save_session: true }),
  });
  return parseJson<StarAnalysisResult>(resp);
}

export async function fetchStarHistory(): Promise<Array<Record<string, unknown>>> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/star/history`, { headers });
  const data = await parseJson<{ items: Array<Record<string, unknown>> }>(resp);
  return data.items;
}

// Module 7: Regional Language-to-English Coach
export async function translateRegionalSentence(payload: {
  source_language: string;
  source_text: string;
  context?: string;
}): Promise<RegionalTranslateResult> {
  const headers = await authHeaders(true);
  const resp = await fetch(`${API_BASE_URL}/api/v1/regional/translate`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson<RegionalTranslateResult>(resp);
}

export async function evaluateRegionalSpeech(payload: {
  source_language: string;
  source_text: string;
  target_english: string;
  spoken_transcript: string;
  duration_seconds: number;
}): Promise<RegionalPracticeResult> {
  const headers = await authHeaders(false);
  const form = new FormData();
  form.append("source_language", payload.source_language);
  form.append("source_text", payload.source_text);
  form.append("target_english", payload.target_english);
  form.append("spoken_transcript", payload.spoken_transcript);
  form.append("duration_seconds", String(payload.duration_seconds));

  const resp = await fetch(`${API_BASE_URL}/api/v1/regional/evaluate-speech`, {
    method: "POST",
    headers,
    body: form,
  });
  return parseJson<RegionalPracticeResult>(resp);
}

export async function fetchRegionalHistory(): Promise<Array<Record<string, unknown>>> {
  const headers = await authHeaders(false);
  const resp = await fetch(`${API_BASE_URL}/api/v1/regional/history`, { headers });
  const data = await parseJson<{ items: Array<Record<string, unknown>> }>(resp);
  return data.items;
}
