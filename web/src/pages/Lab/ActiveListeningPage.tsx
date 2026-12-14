import { useState } from "react";
import { Eye, Headphones, Loader2, Send, Volume2 } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  evaluateListening,
  generateListeningExercise,
  type LabReportData,
} from "../../services/labApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { LabReportPanel, LabVoiceControls } from "./LabComponents";

export function ActiveListeningPage() {
  const recorder = useAudioRecorder();
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [context, setContext] = useState("workplace team meeting");
  const [exercise, setExercise] = useState<Awaited<
    ReturnType<typeof generateListeningExercise>
  > | null>(null);
  const [showPassage, setShowPassage] = useState(false);
  const [selectedMcq, setSelectedMcq] = useState<Record<number, number>>({});
  const [spokenAnswer, setSpokenAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<LabReportData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setBusy(true);
    setError(null);
    setReport(null);
    setSelectedMcq({});
    setSpokenAnswer("");
    setShowPassage(false);
    try {
      const res = await generateListeningExercise(difficulty, context);
      if (!res.ai_configured && res.setup_message) {
        setError(res.setup_message);
        return;
      }
      setExercise(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate listening drill.");
    } finally {
      setBusy(false);
    }
  }

  function speakPassage() {
    if (!exercise?.passage || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(exercise.passage);
    utter.lang = "en-US";
    utter.rate = difficulty === "beginner" ? 0.88 : difficulty === "intermediate" ? 0.96 : 1.05;
    window.speechSynthesis.speak(utter);
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const stt = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (stt.configured && stt.transcript) setSpokenAnswer(stt.transcript);
      else setError(stt.setup_message || "Transcription unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluate() {
    if (!exercise?.passage || !exercise.spoken_question || !spokenAnswer.trim()) {
      setError("Answer the spoken/open comprehension question before submitting.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const mcqPayload = (exercise.mcqs || []).map((q, idx) => ({
        selected_index: selectedMcq[idx] ?? -1,
        correct_index: q.correct_index,
      }));
      const res = await evaluateListening({
        difficulty,
        passage: exercise.passage,
        mcq_answers: mcqPayload,
        spoken_question: exercise.spoken_question,
        spoken_user_answer: spokenAnswer.trim(),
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
        <h1 className="text-2xl font-bold text-slate-900">Active Listening Trainer</h1>
        <p className="mt-1 text-sm text-slate-600">
          Listen carefully to an AI-spoken workplace situation or story, answer comprehension MCQs,
          and summarize key points verbally.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 flex flex-wrap gap-3 items-center">
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
        >
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <input
          value={context}
          onChange={(e) => setContext(e.target.value)}
          placeholder="Context (e.g. client briefing, campus lecture)"
          className="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
        <button
          type="button"
          onClick={handleGenerate}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Headphones className="h-4 w-4" />}
          Generate Audio Exercise
        </button>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {exercise?.passage && (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">{exercise.title || "Listening Task"}</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={speakPassage}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-secondary px-4 py-2 text-xs font-semibold text-white"
              >
                <Volume2 className="h-4 w-4" />
                Play Spoken Passage
              </button>
              <button
                type="button"
                onClick={() => setShowPassage((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <Eye className="h-4 w-4" />
                {showPassage ? "Hide Transcript" : "Show Transcript"}
              </button>
            </div>
          </div>

          {showPassage && (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700 border border-slate-200">
              {exercise.passage}
            </p>
          )}

          {(exercise.mcqs || []).map((q, qIdx) => (
            <div key={qIdx} className="space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                {qIdx + 1}. {q.question}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => setSelectedMcq((prev) => ({ ...prev, [qIdx]: optIdx }))}
                    className={`text-left rounded-xl p-3 text-xs border transition-colors ${
                      selectedMcq[qIdx] === optIdx
                        ? "bg-indigo-50 border-brand-secondary text-brand-primary font-semibold"
                        : "bg-white border-slate-200 text-slate-700"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div className="space-y-2 border-t border-slate-200 pt-4">
            <p className="text-sm font-semibold text-slate-900">
              Spoken Comprehension Question: {exercise.spoken_question}
            </p>
            <LabVoiceControls
              isRecording={recorder.isRecording}
              durationSeconds={recorder.durationSeconds}
              hasAudio={!!recorder.audioBlob}
              transcribing={busy}
              onStart={recorder.startRecording}
              onStop={recorder.stopRecording}
              onTranscribe={handleTranscribe}
            />
            <textarea
              rows={3}
              value={spokenAnswer}
              onChange={(e) => setSpokenAnswer(e.target.value)}
              placeholder="Explain what you heard in your own words..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleEvaluate}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white"
              >
                <Send className="h-4 w-4" />
                Submit Listening Answers
              </button>
            </div>
          </div>
        </div>
      )}

      {report && <LabReportPanel report={report} />}
    </div>
  );
}
