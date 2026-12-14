import { useEffect, useState } from "react";
import { Languages, Loader2, Mic, Send, Square, Volume2 } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  evaluateRegionalSpeech,
  fetchRegionalHistory,
  translateRegionalSentence,
} from "../../services/advancedApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";
import type {
  RegionalPracticeResult,
  RegionalTranslateResult,
} from "../../types/advancedModels";

const SUPPORTED_LANGUAGES = [
  "Hindi",
  "Telugu",
  "Tamil",
  "Kannada",
  "Malayalam",
  "Marathi",
  "Bengali",
  "Gujarati",
  "Punjabi",
  "Urdu",
];

export function RegionalCoachPage() {
  const recorder = useAudioRecorder();

  const [language, setLanguage] = useState("Hindi");
  const [sourceText, setSourceText] = useState("");
  const [context, setContext] = useState("professional workplace / interview");
  const [translating, setTranslating] = useState(false);
  const [translated, setTranslated] = useState<RegionalTranslateResult | null>(null);

  const [spokenTranscript, setSpokenTranscript] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [practiceResult, setPracticeResult] = useState<RegionalPracticeResult | null>(null);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchRegionalHistory().then(setHistory).catch(() => {});
  }, []);

  async function handleTranslate() {
    if (!sourceText.trim()) {
      setError("Enter a sentence in your regional language first.");
      return;
    }
    setError(null);
    setTranslating(true);
    setPracticeResult(null);
    try {
      const res = await translateRegionalSentence({
        source_language: language,
        source_text: sourceText.trim(),
        context,
      });
      setTranslated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Translation failed.");
    } finally {
      setTranslating(false);
    }
  }

  function speakTarget() {
    if (!translated?.natural_english || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(translated.natural_english);
    utter.lang = "en-US";
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setError(null);
    setEvaluating(true);
    try {
      const res = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (!res.configured) {
        setError(res.setup_message || "Speech-to-text is not configured.");
      } else if (res.transcript) {
        setSpokenTranscript(res.transcript);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setEvaluating(false);
    }
  }

  async function handleEvaluateSpeech() {
    if (!translated?.natural_english || !spokenTranscript.trim()) {
      setError("Record and transcribe (or enter) your spoken English practice first.");
      return;
    }
    setError(null);
    setEvaluating(true);
    try {
      const res = await evaluateRegionalSpeech({
        source_language: language,
        source_text: sourceText.trim(),
        target_english: translated.natural_english,
        spoken_transcript: spokenTranscript.trim(),
        duration_seconds: recorder.durationSeconds,
      });
      setPracticeResult(res);
      fetchRegionalHistory().then(setHistory).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setEvaluating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Regional Language-to-English Communication Coach
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter a thought in your regional language, convert it to natural professional English
          while preserving meaning, learn sentence structure, and practice speaking it aloud.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="reg-lang" className="block text-sm font-medium text-slate-700 mb-1.5">
              Source Language
            </label>
            <select
              id="reg-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="reg-ctx" className="block text-sm font-medium text-slate-700 mb-1.5">
              Speaking Context
            </label>
            <input
              id="reg-ctx"
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-text" className="block text-sm font-medium text-slate-700 mb-1.5">
            Sentence in {language} (native script or transliterated)
          </label>
          <textarea
            id="reg-text"
            rows={3}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Example: Mujhe interview ke liye thoda aur time chahiye..."
            className="w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-brand-secondary focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleTranslate}
            disabled={translating}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {translating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Languages className="h-4 w-4" />
            )}
            Convert to Professional English
          </button>
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {translated && (
        <div className="space-y-6">
          {!translated.ai_configured && translated.setup_message && (
            <StatusBanner variant="warning" message={translated.setup_message} />
          )}

          {translated.natural_english && (
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Natural Professional English
                </h2>
                <button
                  type="button"
                  onClick={speakTarget}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Listen Pronunciation
                </button>
              </div>
              <p className="rounded-xl bg-indigo-50 p-4 text-base font-semibold text-brand-primary">
                {translated.natural_english}
              </p>
              {translated.structure_explanation && (
                <p className="text-sm text-slate-700">
                  <strong>Structure Explanation:</strong> {translated.structure_explanation}
                </p>
              )}
              {translated.pronunciation_guide && (
                <p className="text-sm text-slate-700">
                  <strong>Pronunciation Guide:</strong> {translated.pronunciation_guide}
                </p>
              )}
              {translated.useful_expressions.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase text-slate-500 mb-1">
                    Useful Expressions
                  </p>
                  <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                    {translated.useful_expressions.map((exp, i) => (
                      <li key={i}>{exp}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Voice Practice of Converted Sentence */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Practice Speaking This Sentence Aloud
                </h3>
                <div className="flex flex-wrap gap-2">
                  {!recorder.isRecording ? (
                    <button
                      type="button"
                      onClick={recorder.startRecording}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      Record Practice
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={recorder.stopRecording}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Square className="h-3.5 w-3.5" />
                      Stop ({recorder.durationSeconds.toFixed(1)}s)
                    </button>
                  )}
                  {recorder.audioBlob && !recorder.isRecording && (
                    <button
                      type="button"
                      onClick={handleTranscribe}
                      className="rounded-xl bg-brand-secondary px-4 py-2 text-xs font-semibold text-white"
                    >
                      Transcribe Voice
                    </button>
                  )}
                </div>

                <textarea
                  rows={2}
                  value={spokenTranscript}
                  onChange={(e) => setSpokenTranscript(e.target.value)}
                  placeholder="Your spoken English transcript appears here..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleEvaluateSpeech}
                    disabled={evaluating || !spokenTranscript.trim()}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {evaluating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Evaluate Spoken English
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {practiceResult && (
        <div className="space-y-4">
          {practiceResult.setup_message && (
            <StatusBanner variant="warning" message={practiceResult.setup_message} />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <ScoreCard
              label="Meaning Preserved"
              score={practiceResult.meaning_preserved_score}
              accent="emerald"
            />
            <ScoreCard label="Spoken Clarity" score={practiceResult.clarity_score} accent="purple" />
          </div>
          {practiceResult.feedback.length > 0 && (
            <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200">
              <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                {practiceResult.feedback.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Saved Regional Practice ({history.length})
          </h3>
          <div className="divide-y divide-slate-100 text-sm">
            {history.map((item, i) => (
              <div key={i} className="py-2.5 flex justify-between gap-4">
                <span className="truncate text-slate-700">
                  [{String(item.sourceLanguage || "")}] {String(item.targetEnglish || "")}
                </span>
                <span className="font-bold text-brand-primary shrink-0">
                  {Math.round(Number(item.clarityScore || 0))}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
