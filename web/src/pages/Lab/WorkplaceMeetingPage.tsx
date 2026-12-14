import { useState } from "react";
import { Loader2, Send, Users } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  evaluateMeeting,
  sendMeetingTurn,
  startWorkplaceMeeting,
  type LabReportData,
} from "../../services/labApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { LabReportPanel, LabVoiceControls } from "./LabComponents";

const MEETING_SCENARIOS = [
  "Sprint Standup & Project Update",
  "Client Feedback Review & Escalation",
  "Cross-Team Product Feature Pitch",
  "Post-Incident Root Cause Discussion",
];

export function WorkplaceMeetingPage() {
  const recorder = useAudioRecorder();
  const [scenario, setScenario] = useState(MEETING_SCENARIOS[0]);
  const [started, setStarted] = useState(false);
  const [participants, setParticipants] = useState<
    Array<{ name: string; role: string; focus: string }>
  >([]);
  const [history, setHistory] = useState<Array<{ speaker: string; role?: string; message: string }>>(
    []
  );
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<LabReportData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleStart() {
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const res = await startWorkplaceMeeting(scenario);
      if (!res.ai_configured && res.setup_message) {
        setError(res.setup_message);
        return;
      }
      setParticipants(res.participants || []);
      setHistory(res.turns || []);
      setStarted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start meeting.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const stt = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (stt.configured && stt.transcript) setMessage(stt.transcript);
      else setError(stt.setup_message || "Transcription unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSend() {
    if (!message.trim()) return;
    const text = message.trim();
    const next = [...history, { speaker: "You", role: "Team Member", message: text }];
    setHistory(next);
    setMessage("");
    setBusy(true);
    setError(null);
    try {
      const res = await sendMeetingTurn({
        scenario,
        participants,
        history: next,
        user_message: text,
      });
      if (!res.ai_configured && res.setup_message) setError(res.setup_message);
      else setHistory((prev) => [...prev, ...(res.new_turns || [])]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Meeting turn failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluate() {
    setBusy(true);
    setError(null);
    try {
      const res = await evaluateMeeting({
        scenario,
        history: history.map((h) => ({ speaker: h.speaker, message: h.message })),
      });
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Virtual Workplace Meeting Simulator</h1>
        <p className="mt-1 text-sm text-slate-600">
          Practice giving updates, sharing ideas, and responding to feedback with an AI Manager,
          Senior Teammate, and Client Lead.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 flex flex-wrap gap-3 items-center">
        <select
          value={scenario}
          onChange={(e) => setScenario(e.target.value)}
          className="flex-1 min-w-[240px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
        >
          {MEETING_SCENARIOS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleStart}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white"
        >
          <Users className="h-4 w-4" />
          {started ? "Restart Meeting" : "Join Virtual Meeting"}
        </button>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {started && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Meeting Participants</h2>
            {participants.map((p) => (
              <div key={p.name} className="rounded-xl bg-slate-50 p-3 border border-slate-200">
                <p className="text-sm font-bold text-brand-primary">{p.name}</p>
                <p className="text-xs text-brand-secondary">{p.role}</p>
                <p className="text-xs text-slate-600 mt-1">Focus: {p.focus}</p>
              </div>
            ))}
            <button
              type="button"
              onClick={handleEvaluate}
              disabled={busy}
              className="w-full rounded-xl bg-brand-secondary py-2.5 text-sm font-semibold text-white"
            >
              End &amp; Evaluate Meeting
            </button>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 lg:col-span-2 space-y-4">
            <div className="max-h-80 overflow-y-auto space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              {history.map((h, i) => (
                <div
                  key={i}
                  className={`rounded-xl p-3 text-sm ${
                    h.speaker === "You"
                      ? "bg-brand-primary text-white ml-8"
                      : "bg-white border border-slate-200 mr-8"
                  }`}
                >
                  <p className="text-[11px] font-bold uppercase opacity-75">
                    {h.speaker} {h.role ? `(${h.role})` : ""}
                  </p>
                  <p className="mt-1">{h.message}</p>
                </div>
              ))}
            </div>
            <LabVoiceControls
              isRecording={recorder.isRecording}
              durationSeconds={recorder.durationSeconds}
              hasAudio={!!recorder.audioBlob}
              transcribing={busy}
              onStart={recorder.startRecording}
              onStop={recorder.stopRecording}
              onTranscribe={handleTranscribe}
            />
            <div className="flex gap-2">
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSend();
                }}
                placeholder="Give your update or respond to teammates..."
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={busy || !message.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Speak
              </button>
            </div>
          </div>
        </div>
      )}

      {report && <LabReportPanel report={report} />}
    </div>
  );
}
