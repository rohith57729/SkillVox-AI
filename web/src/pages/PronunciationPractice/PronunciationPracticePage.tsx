import { useState } from "react";
import { Loader2, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { assessPronunciationAudio } from "../../services/aiApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";
import type { PronunciationResult } from "../../types/models";

const PRONUNCIATION_DRILLS = [
  {
    level: "Intermediate",
    text: "Effective communication builds trust across technical and non-technical teams.",
  },
  {
    level: "Intermediate",
    text: "I thoroughly analyzed the architecture before proposing a scalable solution.",
  },
  {
    level: "Advanced",
    text: "Throughout my internship, I collaborated with stakeholders to prioritize deliverables.",
  },
  {
    level: "Word Drill",
    text: "Entrepreneurship, thoroughly, pronunciation, schedule, prioritization, collaboration.",
  },
];

export function PronunciationPracticePage() {
  const recorder = useAudioRecorder();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [customText, setCustomText] = useState(PRONUNCIATION_DRILLS[0].text);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PronunciationResult | null>(null);

  function selectDrill(idx: number) {
    setSelectedIndex(idx);
    setCustomText(PRONUNCIATION_DRILLS[idx].text);
    setResult(null);
    setError(null);
  }

  function speakReference() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(customText);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  }

  async function handleAssess() {
    if (!recorder.audioBlob) {
      setError("Please record your voice saying the target text first.");
      return;
    }
    setError(null);
    setEvaluating(true);
    try {
      const res = await assessPronunciationAudio(recorder.audioBlob, customText.trim());
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run pronunciation assessment.");
    } finally {
      setEvaluating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pronunciation Practice</h1>
        <p className="mt-1 text-sm text-slate-600">
          Listen to the reference phrase, record your pronunciation, and compare spoken words with
          the expected text.
        </p>
      </div>

      {/* Drill Selector */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PRONUNCIATION_DRILLS.map((drill, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => selectDrill(idx)}
            className={`text-left rounded-2xl p-4 border transition-colors ${
              selectedIndex === idx
                ? "bg-indigo-50 border-brand-secondary/50 text-brand-primary"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span className="text-[11px] font-bold uppercase text-brand-secondary">
              {drill.level}
            </span>
            <p className="mt-1 text-xs line-clamp-2">{drill.text}</p>
          </button>
        ))}
      </div>

      {/* Practice Card */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-5">
        <div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="expected-text" className="text-sm font-medium text-slate-700">
              Expected Sentence / Words
            </label>
            <button
              type="button"
              onClick={speakReference}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Listen Reference
            </button>
          </div>
          <textarea
            id="expected-text"
            rows={2}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-base font-medium text-slate-900 focus:border-brand-secondary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!recorder.isRecording ? (
            <button
              type="button"
              onClick={recorder.startRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light"
            >
              <Mic className="h-4 w-4" />
              Record Pronunciation
            </button>
          ) : (
            <button
              type="button"
              onClick={recorder.stopRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
            >
              <Square className="h-4 w-4" />
              Stop ({recorder.durationSeconds.toFixed(1)}s)
            </button>
          )}

          {recorder.audioBlob && !recorder.isRecording && (
            <>
              <button
                type="button"
                onClick={handleAssess}
                disabled={evaluating}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-secondary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {evaluating && <Loader2 className="h-4 w-4 animate-spin" />}
                {evaluating ? "Evaluating..." : "Check Pronunciation"}
              </button>
              <button
                type="button"
                onClick={() => {
                  recorder.resetRecording();
                  setResult(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </>
          )}
        </div>

        {recorder.audioUrl && (
          <audio controls src={recorder.audioUrl} className="w-full max-w-md" />
        )}

        {recorder.error && <StatusBanner variant="error" message={recorder.error} />}
        {error && <StatusBanner variant="error" message={error} />}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <ScoreCard label="Word Match" score={result.word_match_ratio} accent="navy" />
            <ScoreCard label="Accuracy" score={result.accuracy_score} accent="emerald" />
            <ScoreCard label="Fluency" score={result.fluency_score} accent="purple" />
            <ScoreCard label="Completeness" score={result.completeness_score} accent="sky" />
            <ScoreCard label="Prosody" score={result.prosody_score} accent="navy" />
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Comparison Result</h3>
            <p className="text-sm">
              <span className="font-semibold text-slate-600">Expected:</span>{" "}
              {result.expected_text}
            </p>
            <p className="text-sm">
              <span className="font-semibold text-slate-600">Recognized:</span>{" "}
              {result.recognized_text || "Not available without speech-to-text configuration."}
            </p>
            {result.feedback.length > 0 && (
              <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                {result.feedback.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
