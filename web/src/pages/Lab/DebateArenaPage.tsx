import { useEffect, useState } from "react";
import { Loader2, Send, Swords } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  evaluateDebate,
  fetchDebateTopics,
  sendDebateTurn,
  startDebate,
  type LabReportData,
} from "../../services/labApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { LabReportPanel, LabVoiceControls } from "./LabComponents";

export function DebateArenaPage() {
  const recorder = useAudioRecorder();
  const [categories, setCategories] = useState<Record<string, string[]>>({
    Technology: ["AI coding assistants help students learn faster rather than weakening fundamentals."],
  });
  const [category, setCategory] = useState("Technology");
  const [topic, setTopic] = useState(
    "AI coding assistants help students learn faster rather than weakening fundamentals."
  );
  const [stance, setStance] = useState<"for" | "against">("for");
  const [started, setStarted] = useState(false);
  const [history, setHistory] = useState<Array<{ speaker: string; message: string }>>([]);
  const [argument, setArgument] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<LabReportData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDebateTopics()
      .then((cats) => {
        setCategories(cats);
        const firstCat = Object.keys(cats)[0];
        if (firstCat) {
          setCategory(firstCat);
          setTopic(cats[firstCat][0] || "");
        }
      })
      .catch(() => {});
  }, []);

  async function handleStart() {
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const res = await startDebate({ category, topic, user_stance: stance });
      if (!res.ai_configured && res.setup_message) {
        setError(res.setup_message);
        return;
      }
      const msg = [res.ai_rebuttal, res.follow_up_question].filter(Boolean).join(" ");
      setHistory([{ speaker: `AI Opponent (${stance === "for" ? "Against" : "For"})`, message: msg }]);
      setStarted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start debate.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const stt = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (stt.configured && stt.transcript) setArgument(stt.transcript);
      else setError(stt.setup_message || "Transcription unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSend() {
    if (!argument.trim()) return;
    const text = argument.trim();
    const next = [...history, { speaker: "You", message: text }];
    setHistory(next);
    setArgument("");
    setBusy(true);
    setError(null);
    try {
      const res = await sendDebateTurn({
        topic,
        user_stance: stance,
        history: next,
        user_argument: text,
      });
      if (!res.ai_configured && res.setup_message) {
        setError(res.setup_message);
      } else {
        const msg = [res.ai_rebuttal, res.follow_up_question].filter(Boolean).join(" ");
        setHistory((prev) => [...prev, { speaker: "AI Opponent", message: msg }]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Debate turn failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluate() {
    setBusy(true);
    setError(null);
    try {
      const res = await evaluateDebate({ topic, user_stance: stance, history });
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
        <h1 className="text-2xl font-bold text-slate-900">AI Debate Arena</h1>
        <p className="mt-1 text-sm text-slate-600">
          Pick a topic and stance; the AI argues the opposite side and scores your logic,
          clarity, grammar, confidence, and rebuttal quality.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 grid gap-4 md:grid-cols-4">
        <select
          value={category}
          onChange={(e) => {
            const c = e.target.value;
            setCategory(c);
            setTopic((categories[c] || [])[0] || "");
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {Object.keys(categories).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="md:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {(categories[category] || []).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={stance}
            onChange={(e) => setStance(e.target.value as "for" | "against")}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm"
          >
            <option value="for">Argue For</option>
            <option value="against">Argue Against</option>
          </select>
          <button
            type="button"
            onClick={handleStart}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white"
          >
            <Swords className="h-4 w-4" />
            {started ? "Restart" : "Start"}
          </button>
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {started && (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm font-semibold text-brand-primary">{topic}</p>
            <button
              type="button"
              onClick={handleEvaluate}
              disabled={busy}
              className="rounded-xl bg-brand-secondary px-4 py-2 text-xs font-semibold text-white"
            >
              Finish &amp; Get Debate Report
            </button>
          </div>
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
              value={argument}
              onChange={(e) => setArgument(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSend();
              }}
              placeholder="Present your argument or rebuttal..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={busy || !argument.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Argue
            </button>
          </div>
        </div>
      )}

      {report && <LabReportPanel report={report} />}
    </div>
  );
}
