import { useEffect, useState } from "react";
import { Award, Loader2, Mic, Send, Square, Volume2 } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  analyzeElsaPhonetics,
  evaluateExamAttempt,
  fetchExamPrompts,
} from "../../services/platformApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";

interface ElsaStudioPageProps {
  initialTab?: "phonetics" | "accent" | "intonation" | "shadowing" | "exams";
}

export function ElsaStudioPage({ initialTab = "phonetics" }: ElsaStudioPageProps) {
  const recorder = useAudioRecorder();

  const [tab, setTab] = useState(initialTab);
  const [phrase, setPhrase] = useState("Entrepreneurship requires consistent prioritization.");
  const [accent, setAccent] = useState<"en-US" | "en-GB" | "en-AU">("en-US");
  const [spoken, setSpoken] = useState("");
  const [phonetics, setPhonetics] = useState<Awaited<ReturnType<typeof analyzeElsaPhonetics>> | null>(
    null
  );

  // Exam prep state
  const [exam, setExam] = useState<"IELTS" | "TOEFL" | "TOEIC">("IELTS");
  const [examPrompts, setExamPrompts] = useState<Array<{ id: string; part: string; prompt: string; tips: string }>>([]);
  const [examAnswer, setExamAnswer] = useState("");
  const [examEval, setExamEval] = useState<Awaited<ReturnType<typeof evaluateExamAttempt>> | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  function speakPhrase() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(phrase);
    utter.lang = accent;
    utter.rate = 0.9;
    window.speechSynthesis.speak(utter);
  }

  async function handleAnalyzePhonetics() {
    if (!phrase.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await analyzeElsaPhonetics({
        text: phrase.trim(),
        accent,
        spoken_transcript: spoken.trim() || undefined,
      });
      setPhonetics(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Phonetic analysis failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const res = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (res.configured && res.transcript) {
        if (tab === "exams") setExamAnswer(res.transcript);
        else setSpoken(res.transcript);
      } else {
        setError(res.setup_message || "Speech-to-text not configured.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadExamPrompts() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetchExamPrompts(exam, "speaking");
      if (!res.ai_configured && res.setup_message) setError(res.setup_message);
      setExamPrompts(res.prompts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load exam prompts.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluateExam() {
    const promptText = examPrompts[0]?.prompt || `Speak for 60 seconds for ${exam} practice.`;
    if (!examAnswer.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await evaluateExamAttempt({
        exam,
        task_type: "speaking",
        prompt: promptText,
        response_text: examAnswer.trim(),
        duration_seconds: recorder.durationSeconds,
      });
      setExamEval(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Exam evaluation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          English Pronunciation, Accent, Shadowing &amp; Exam Lab
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          IPA syllable breakdown, American/British/Australian accent guidance, word stress &amp;
          intonation, shadowing practice, and IELTS/TOEFL/TOEIC prep.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["phonetics", "Phonemes & Syllables"],
            ["accent", "Accent Training"],
            ["intonation", "Word Stress & Intonation"],
            ["shadowing", "Shadowing Practice"],
            ["exams", "IELTS / TOEFL / TOEIC"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === id
                ? "bg-brand-primary text-white"
                : "bg-white text-slate-700 border border-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {tab === "exams" ? (
        <div className="space-y-4">
          <StatusBanner
            variant="info"
            title="Practice Mode Disclaimer"
            message="SkillVox AI provides practice feedback and estimated practice bands only — never official IELTS, TOEFL, or TOEIC examination scores."
          />
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
            <div className="flex flex-wrap gap-3 items-center">
              <select
                value={exam}
                onChange={(e) => setExam(e.target.value as typeof exam)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
              >
                <option value="IELTS">IELTS Speaking</option>
                <option value="TOEFL">TOEFL Speaking</option>
                <option value="TOEIC">TOEIC Speaking</option>
              </select>
              <button
                type="button"
                onClick={handleLoadExamPrompts}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-secondary px-4 py-2 text-sm font-semibold text-white"
              >
                <Award className="h-4 w-4" />
                Generate {exam} Practice Prompts
              </button>
            </div>
            {examPrompts.length > 0 && (
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 text-sm space-y-1">
                <p className="text-xs font-bold uppercase text-brand-secondary">
                  {examPrompts[0].part}
                </p>
                <p className="font-semibold text-slate-900">{examPrompts[0].prompt}</p>
                <p className="text-xs text-slate-600">{examPrompts[0].tips}</p>
              </div>
            )}
            <textarea
              rows={4}
              value={examAnswer}
              onChange={(e) => setExamAnswer(e.target.value)}
              placeholder="Record or type your practice response..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
            <button
              type="button"
              onClick={handleEvaluateExam}
              disabled={busy || !examAnswer.trim()}
              className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white"
            >
              Evaluate {exam} Practice
            </button>
          </div>
          {examEval && examEval.scores && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-4">
                <ScoreCard label="Fluency" score={examEval.scores.fluency_and_coherence} />
                <ScoreCard label="Lexical" score={examEval.scores.lexical_resource} accent="purple" />
                <ScoreCard label="Grammar" score={examEval.scores.grammatical_accuracy} accent="sky" />
                <ScoreCard label="Task" score={examEval.scores.task_achievement} accent="emerald" />
              </div>
              <div className="rounded-2xl bg-white p-5 border border-slate-200 text-sm space-y-2">
                <p className="font-bold text-brand-primary">{examEval.estimated_practice_band}</p>
                <p className="text-xs text-slate-500">{examEval.disclaimer}</p>
                {examEval.model_response && (
                  <p className="text-slate-700 pt-2">
                    <strong>Model Practice Example:</strong> {examEval.model_response}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
            <div className="flex flex-wrap gap-3 items-center justify-between">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold uppercase text-slate-500">
                  Reference Accent:
                </label>
                <select
                  value={accent}
                  onChange={(e) => setAccent(e.target.value as typeof accent)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="en-US">American English (en-US)</option>
                  <option value="en-GB">British English (en-GB)</option>
                  <option value="en-AU">Australian English (en-AU)</option>
                </select>
              </div>
              <button
                type="button"
                onClick={speakPhrase}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <Volume2 className="h-4 w-4" />
                Listen Reference ({accent})
              </button>
            </div>

            <textarea
              rows={2}
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3 text-base font-medium"
            />

            <div className="flex flex-wrap gap-2 items-center">
              {!recorder.isRecording ? (
                <button
                  type="button"
                  onClick={recorder.startRecording}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white"
                >
                  <Mic className="h-4 w-4" />
                  Record Shadowing
                </button>
              ) : (
                <button
                  type="button"
                  onClick={recorder.stopRecording}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  <Square className="h-4 w-4" />
                  Stop ({recorder.durationSeconds.toFixed(1)}s)
                </button>
              )}
              {recorder.audioBlob && !recorder.isRecording && (
                <button
                  type="button"
                  onClick={handleTranscribe}
                  className="rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-brand-secondary"
                >
                  Transcribe Spoken Attempt
                </button>
              )}
              <button
                type="button"
                onClick={handleAnalyzePhonetics}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-secondary px-4 py-2 text-xs font-semibold text-white ml-auto"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Analyze IPA, Stress &amp; Intonation
              </button>
            </div>

            {spoken && (
              <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">
                <strong>Your Recognized Speech:</strong> {spoken}
              </p>
            )}
          </div>

          {phonetics && (
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3 text-sm">
              {phonetics.word_comparison_note && (
                <StatusBanner variant="info" message={phonetics.word_comparison_note} />
              )}
              {phonetics.phonetic_ipa && (
                <p>
                  <strong>IPA ({phonetics.accent}):</strong>{" "}
                  <span className="font-mono text-brand-primary">{phonetics.phonetic_ipa}</span>
                </p>
              )}
              {phonetics.syllable_breakdown.length > 0 && (
                <p>
                  <strong>Syllables:</strong> {phonetics.syllable_breakdown.join(" • ")}
                </p>
              )}
              {phonetics.intonation_pattern && (
                <p>
                  <strong>Intonation &amp; Rhythm:</strong> {phonetics.intonation_pattern}
                </p>
              )}
              {phonetics.sound_tips.length > 0 && (
                <ul className="list-disc pl-5 text-slate-700 space-y-1">
                  {phonetics.sound_tips.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
