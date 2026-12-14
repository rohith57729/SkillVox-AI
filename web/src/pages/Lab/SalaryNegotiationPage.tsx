import { useState } from "react";
import { DollarSign, Loader2, Send } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  evaluateSalary,
  sendSalaryTurn,
  type LabReportData,
} from "../../services/labApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { LabReportPanel, LabVoiceControls } from "./LabComponents";

export function SalaryNegotiationPage() {
  const recorder = useAudioRecorder();
  const [role, setRole] = useState("Junior Software Engineer");
  const [offeredSalary, setOfferedSalary] = useState("7.5 LPA");
  const [targetSalary, setTargetSalary] = useState("9.0 LPA + relocation");
  const [history, setHistory] = useState<Array<{ speaker: string; message: string; hint?: string }>>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<LabReportData | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    const next = [...history, { speaker: "Candidate", message: text }];
    setHistory(next);
    setMessage("");
    setBusy(true);
    setError(null);
    try {
      const res = await sendSalaryTurn({
        role,
        offered_salary: offeredSalary,
        target_salary: targetSalary,
        history: next.map((h) => ({ speaker: h.speaker, message: h.message })),
        user_message: text,
      });
      if (!res.ai_configured && res.setup_message) setError(res.setup_message);
      else {
        setHistory((prev) => [
          ...prev,
          {
            speaker: "HR Hiring Manager",
            message: res.recruiter_reply || "",
            hint: res.negotiation_hint,
          },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Negotiation turn failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluate() {
    if (history.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await evaluateSalary({
        role,
        offered_salary: offeredSalary,
        target_salary: targetSalary,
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
        <h1 className="text-2xl font-bold text-slate-900">AI Salary Negotiation Simulator</h1>
        <p className="mt-1 text-sm text-slate-600">
          Practice discussing salary expectations, benefits, and counteroffers with an AI hiring
          manager.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 grid gap-3 md:grid-cols-3">
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Target Role"
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <input
          value={offeredSalary}
          onChange={(e) => setOfferedSalary(e.target.value)}
          placeholder="Initial Offer"
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <input
          value={targetSalary}
          onChange={(e) => setTargetSalary(e.target.value)}
          placeholder="Your Target Package"
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div className="flex justify-between items-center">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-brand-secondary">
            <DollarSign className="h-4 w-4" />
            Offer Discussion ({offeredSalary} vs {targetSalary})
          </span>
          <button
            type="button"
            onClick={handleEvaluate}
            disabled={busy || history.length === 0}
            className="rounded-xl bg-brand-secondary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            Finish &amp; Evaluate Negotiation
          </button>
        </div>

        <div className="min-h-[180px] max-h-80 overflow-y-auto space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          {history.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">
              Open the negotiation below (e.g., thank HR for the offer and present your counteroffer
              with market/project reasoning).
            </p>
          ) : (
            history.map((h, i) => (
              <div
                key={i}
                className={`rounded-xl p-3 text-sm ${
                  h.speaker === "Candidate"
                    ? "bg-brand-primary text-white ml-8"
                    : "bg-white border border-slate-200 mr-8"
                }`}
              >
                <p className="text-[11px] font-bold uppercase opacity-75">{h.speaker}</p>
                <p className="mt-1">{h.message}</p>
                {h.hint && (
                  <p className="mt-1.5 text-xs bg-indigo-50 text-brand-secondary px-2 py-1 rounded">
                    Strategy hint: {h.hint}
                  </p>
                )}
              </div>
            ))
          )}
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
            placeholder="Share your salary counteroffer or benefits question..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={busy || !message.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send
          </button>
        </div>
      </div>

      {report && <LabReportPanel report={report} />}
    </div>
  );
}
