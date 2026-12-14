import { useEffect, useState } from "react";
import { CheckCircle2, Flame, Loader2, Mic, RefreshCw, Send, Square, Trophy } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  fetchDailyChallenges,
  submitDailyChallenge,
} from "../../services/advancedApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import type {
  CompleteChallengeResult,
  DailyChallengeItem,
  DailyChallengesResult,
} from "../../types/advancedModels";

export function DailyChallengesPage() {
  const recorder = useAudioRecorder();

  const [data, setData] = useState<DailyChallengesResult | null>(null);
  const [selected, setSelected] = useState<DailyChallengeItem | null>(null);
  const [responseText, setResponseText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<CompleteChallengeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadChallenges(refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDailyChallenges(refresh);
      setData(res);
      if (res.challenges.length > 0 && (refresh || !selected)) {
        setSelected(res.challenges[0]);
      } else if (res.challenges.length > 0 && selected) {
        const updated = res.challenges.find((c) => c.id === selected.id) || res.challenges[0];
        setSelected(updated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load daily challenges.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadChallenges();
  }, []);

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (!res.configured) {
        setError(res.setup_message || "Speech-to-text not configured.");
      } else if (res.transcript) {
        setResponseText(res.transcript);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit() {
    if (!selected || !responseText.trim()) {
      setError("Please enter or record your challenge response first.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await submitDailyChallenge({
        challenge_id: selected.id,
        challenge_type: selected.type,
        prompt: selected.prompt,
        response_text: responseText.trim(),
        duration_seconds: recorder.durationSeconds,
      });
      setFeedback(res);
      setResponseText("");
      await loadChallenges();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Adaptive Daily Challenges</h1>
          <p className="mt-1 text-sm text-slate-600">
            Personalized daily speaking, vocabulary, pronunciation, and interview drills adapted to
            your progress and weak areas.
          </p>
        </div>

        {data && (
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-sm font-bold text-amber-800">
              <Flame className="h-4 w-4 text-amber-600" />
              {data.streak_days} Day Streak
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3.5 py-2 text-sm font-bold text-brand-primary capitalize">
              <Trophy className="h-4 w-4 text-brand-secondary" />
              {data.difficulty} &bull; {data.total_completed} Done
            </span>
            <button
              type="button"
              onClick={() => void loadChallenges(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Questions
            </button>
          </div>
        )}
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {data?.setup_message && <StatusBanner variant="info" message={data.setup_message} />}

      {loading ? (
        <div className="rounded-2xl bg-white p-12 text-center border border-slate-200">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-primary" />
        </div>
      ) : data ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {data.challenges.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSelected(ch);
                  setFeedback(null);
                  setError(null);
                }}
                className={`w-full text-left rounded-2xl p-4 border transition-colors ${
                  selected?.id === ch.id
                    ? "bg-indigo-50 border-brand-secondary/50 text-brand-primary"
                    : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase text-brand-secondary">
                    {ch.type}
                  </span>
                  {ch.completed && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                </div>
                <p className="mt-1 font-semibold text-sm">{ch.title}</p>
                <p className="mt-1 text-xs text-slate-500">Focus: {ch.target_weakness}</p>
              </button>
            ))}
          </div>

          {selected && (
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4 lg:col-span-2">
              <span className="text-xs font-bold uppercase text-brand-secondary">
                {selected.type} &bull; {selected.difficulty}
              </span>
              <h2 className="text-lg font-bold text-slate-900">{selected.title}</h2>
              <p className="text-sm text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200">
                {selected.prompt}
              </p>

              <div className="flex flex-wrap gap-2">
                {!recorder.isRecording ? (
                  <button
                    type="button"
                    onClick={recorder.startRecording}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Record Voice
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={recorder.stopRecording}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Stop ({recorder.durationSeconds.toFixed(1)}s)
                  </button>
                )}
                {recorder.audioBlob && !recorder.isRecording && (
                  <button
                    type="button"
                    onClick={handleTranscribe}
                    className="rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-brand-secondary"
                  >
                    Transcribe Audio
                  </button>
                )}
              </div>

              <textarea
                rows={4}
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder="Write or voice-transcribe your challenge response..."
                className="w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-brand-secondary focus:outline-none"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting || !responseText.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Submit Challenge
                </button>
              </div>

              {feedback && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm space-y-1">
                  <p className="font-bold text-emerald-900">
                    Challenge Completed!{" "}
                    {feedback.score !== null && feedback.score !== undefined
                      ? `Score: ${feedback.score}%`
                      : ""}
                  </p>
                  <p className="text-emerald-800">{feedback.feedback || feedback.setup_message}</p>
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
