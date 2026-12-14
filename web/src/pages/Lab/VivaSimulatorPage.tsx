import { useState } from "react";
import { GraduationCap, Loader2, Send } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  evaluateViva,
  sendVivaTurn,
  type LabReportData,
} from "../../services/labApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { LabReportPanel, LabVoiceControls } from "./LabComponents";

export function VivaSimulatorPage() {
  const recorder = useAudioRecorder();
  const [projectTitle, setProjectTitle] = useState("SkillVox AI Communication System");
  const [subject, setSubject] = useState("Final-Year Computer Science Project");
  const [started, setStarted] = useState(false);
  const [history, setHistory] = useState<Array<{ speaker: string; message: string }>>([]);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<LabReportData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleStartViva() {
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const res = await sendVivaTurn({
        project_title: projectTitle.trim(),
        subject: subject.trim(),
        history: [],
        user_answer: "",
      });
      if (!res.ai_configured && res.setup_message) {
        setError(res.setup_message);
        return;
      }
      const msg = [res.examiner_comment, res.next_question].filter(Boolean).join(" ");
      setHistory([{ speaker: "College Examiner", message: msg }]);
      setStarted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start viva.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const stt = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (stt.configured && stt.transcript) setAnswer(stt.transcript);
      else setError(stt.setup_message || "Transcription unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAnswer() {
    if (!answer.trim()) return;
    const text = answer.trim();
    const next = [...history, { speaker: "Student", message: text }];
    setHistory(next);
    setAnswer("");
    setBusy(true);
    setError(null);
    try {
      const res = await sendVivaTurn({
        project_title: projectTitle.trim(),
        subject: subject.trim(),
        history: next,
        user_answer: text,
      });
      if (!res.ai_configured && res.setup_message) setError(res.setup_message);
      else {
        const msg = [res.examiner_comment, res.next_question].filter(Boolean).join(" ");
        setHistory((prev) => [...prev, { speaker: "College Examiner", message: msg }]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Viva turn failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluate() {
    setBusy(true);
    setError(null);
    try {
      const res = await evaluateViva({ project_title: projectTitle, subject, history });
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
        <h1 className="text-2xl font-bold text-slate-900">
          AI Viva &amp; Academic Presentation Simulator
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter your project title or subject. The AI college examiner asks sequential viva &amp;
          follow-up questions and scores technical explanation, clarity, confidence, and
          completeness.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 grid gap-3 md:grid-cols-3">
        <input
          value={projectTitle}
          onChange={(e) => setProjectTitle(e.target.value)}
          placeholder="Project Title or Academic Topic"
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject / Department"
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <button
          type="button"
          onClick={handleStartViva}
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
        >
          <GraduationCap className="h-4 w-4" />
          {started ? "Restart Viva Session" : "Start Viva Examination"}
        </button>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {started && (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold uppercase text-brand-secondary">
              Viva Examination Room
            </span>
            <button
              type="button"
              onClick={handleEvaluate}
              disabled={busy}
              className="rounded-xl bg-brand-secondary px-4 py-2 text-xs font-semibold text-white"
            >
              Finish &amp; Generate Viva Report
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            {history.map((h, i) => (
              <div
                key={i}
                className={`rounded-xl p-3 text-sm ${
                  h.speaker === "Student"
                    ? "bg-brand-primary text-white ml-8"
                    : "bg-white border border-slate-200 mr-8"
                }`}
              >
                <p className="text-[11px] font-bold uppercase opacity-75">{h.speaker}</p>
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
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAnswer();
              }}
              placeholder="Answer the examiner's question..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={handleAnswer}
              disabled={busy || !answer.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Answer
            </button>
          </div>
        </div>
      )}

      {report && <LabReportPanel report={report} />}
    </div>
  );
}
