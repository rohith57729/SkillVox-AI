import { useEffect, useState } from "react";
import { Loader2, Mic, RefreshCw, Send, Square, Timer } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  evaluateImpromptu60s,
  fetchImpromptuTopic,
  type LabReportData,
} from "../../services/labApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { LabReportPanel } from "./LabComponents";

export function ImpromptuChallengePage() {
  const recorder = useAudioRecorder();

  const [topic, setTopic] = useState("Why clear communication matters as much as technical skill.");
  const [tip, setTip] = useState("");
  const [phase, setPhase] = useState<"idle" | "prep" | "speaking" | "review">("idle");
  const [countdown, setCountdown] = useState(10);
  const [transcript, setTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<LabReportData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadNewTopic() {
    setError(null);
    setReport(null);
    setTranscript("");
    setPhase("idle");
    try {
      const res = await fetchImpromptuTopic();
      setTopic(res.topic);
      setTip(res.tip);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load topic.");
    }
  }

  useEffect(() => {
    loadNewTopic();
  }, []);

  useEffect(() => {
    if (phase === "prep") {
      if (countdown <= 0) {
        setPhase("speaking");
        setCountdown(60);
        recorder.startRecording();
        return;
      }
      const t = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
      return () => window.clearTimeout(t);
    }
    if (phase === "speaking") {
      if (countdown <= 0) {
        recorder.stopRecording();
        setPhase("review");
        return;
      }
      const t = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
      return () => window.clearTimeout(t);
    }
  }, [phase, countdown]);

  function startChallenge() {
    setReport(null);
    setError(null);
    setCountdown(10);
    setPhase("prep");
  }

  function finishSpeakingEarly() {
    recorder.stopRecording();
    setPhase("review");
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const stt = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (stt.configured && stt.transcript) setTranscript(stt.transcript);
      else setError(stt.setup_message || "Transcription unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluate() {
    if (!transcript.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await evaluateImpromptu60s({
        topic,
        transcript: transcript.trim(),
        duration_seconds: recorder.durationSeconds || 60 - countdown,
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            60-Second Impromptu Speaking Challenge
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            10 seconds to organize your thoughts, 60 seconds to speak — scored on fluency,
            pronunciation clarity, grammar, vocabulary, relevance, and speed.
          </p>
        </div>
        <button
          type="button"
          onClick={loadNewTopic}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          New Topic
        </button>
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-5">
        <div className="rounded-xl bg-indigo-50 p-5 border border-indigo-200">
          <p className="text-xs font-bold uppercase text-brand-secondary">Impromptu Topic</p>
          <p className="mt-1 text-lg font-bold text-brand-primary">{topic}</p>
          {tip && <p className="mt-1 text-xs text-slate-600">{tip}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {phase === "idle" || phase === "review" ? (
            <button
              type="button"
              onClick={startChallenge}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Timer className="h-4 w-4" />
              Start 10s Prep + 60s Speech
            </button>
          ) : phase === "prep" ? (
            <div className="inline-flex items-center gap-2 rounded-xl bg-amber-100 px-5 py-2.5 text-sm font-bold text-amber-900">
              <Timer className="h-4 w-4" />
              Prepare: {countdown}s remaining...
            </div>
          ) : (
            <button
              type="button"
              onClick={finishSpeakingEarly}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Square className="h-4 w-4" />
              Speaking ({countdown}s left) — Stop
            </button>
          )}

          {recorder.audioBlob && !recorder.isRecording && (
            <button
              type="button"
              onClick={handleTranscribe}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-secondary px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Mic className="h-4 w-4" />
              Convert Speech to Text
            </button>
          )}
        </div>

        <textarea
          rows={4}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Your 60-second speech transcript..."
          className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
        />

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleEvaluate}
            disabled={busy || !transcript.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Evaluate 60s Challenge
          </button>
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {report && <LabReportPanel report={report} />}
    </div>
  );
}
