import { auth } from "../config/firebase";
import type {
  BackendSystemStatus,
  CommunicationAnalysisResult,
  GrammarAnalysisResult,
  InterviewEvaluationResult,
  InterviewQuestionItem,
  PronunciationResult,
  TranscriptionResult,
} from "../types/models";

const API_BASE_URL = (import.meta.env.VITE_AI_BACKEND_URL || "http://localhost:8000").replace(
  /\/$/,
  ""
);

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be signed in to perform this action.");
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function parseResponse<T>(resp: Response): Promise<T> {
  if (!resp.ok) {
    let detail = `Request failed (${resp.status})`;
    try {
      const body = (await resp.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Ignore JSON parse error on non-JSON responses
    }
    throw new Error(detail);
  }
  return (await resp.json()) as T;
}

export async function fetchBackendStatus(): Promise<BackendSystemStatus> {
  const resp = await fetch(`${API_BASE_URL}/api/v1/status`);
  return parseResponse<BackendSystemStatus>(resp);
}

export async function transcribeAudioBlob(
  audioBlob: Blob,
  durationSeconds: number
): Promise<TranscriptionResult> {
  const headers = await getAuthHeaders();
  const formData = new FormData();
  formData.append("audio", audioBlob, "recording.webm");
  formData.append("duration_seconds", String(durationSeconds));

  const resp = await fetch(`${API_BASE_URL}/api/v1/speech/transcribe`, {
    method: "POST",
    headers,
    body: formData,
  });
  return parseResponse<TranscriptionResult>(resp);
}

export async function analyzeCommunicationAnswer(payload: {
  question: string;
  transcript: string;
  duration_seconds: number;
  audio_storage_path?: string | null;
  save_session?: boolean;
}): Promise<CommunicationAnalysisResult> {
  const headers = await getAuthHeaders();
  const resp = await fetch(`${API_BASE_URL}/api/v1/analysis/communication`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  return parseResponse<CommunicationAnalysisResult>(resp);
}

export async function analyzeGrammarText(payload: {
  text: string;
  question?: string;
  save_session?: boolean;
}): Promise<GrammarAnalysisResult> {
  const headers = await getAuthHeaders();
  const resp = await fetch(`${API_BASE_URL}/api/v1/analysis/grammar`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  return parseResponse<GrammarAnalysisResult>(resp);
}

export async function assessPronunciationAudio(
  audioBlob: Blob,
  expectedText: string
): Promise<PronunciationResult> {
  const headers = await getAuthHeaders();
  const formData = new FormData();
  formData.append("expected_text", expectedText);
  formData.append("audio", audioBlob, "pronunciation.webm");

  const resp = await fetch(`${API_BASE_URL}/api/v1/speech/pronunciation`, {
    method: "POST",
    headers,
    body: formData,
  });
  return parseResponse<PronunciationResult>(resp);
}

export async function fetchInterviewQuestions(
  category: "all" | "technical" | "hr" | "general" = "all"
): Promise<InterviewQuestionItem[]> {
  const resp = await fetch(`${API_BASE_URL}/api/v1/interview/questions?category=${category}`);
  const body = await parseResponse<{ questions: InterviewQuestionItem[] }>(resp);
  return body.questions;
}

export async function evaluateInterviewResponse(payload: {
  category: "technical" | "hr" | "general";
  question: string;
  answer_transcript: string;
  duration_seconds: number;
  save_session?: boolean;
}): Promise<InterviewEvaluationResult> {
  const headers = await getAuthHeaders();
  const resp = await fetch(`${API_BASE_URL}/api/v1/interview/evaluate`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  return parseResponse<InterviewEvaluationResult>(resp);
}
