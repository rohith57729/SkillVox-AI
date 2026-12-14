import { useState } from "react";
import { BarChart3, Loader2, Mic, Square } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  fetchSpeechAnalytics,
  type SpeechAnalyticsData,
} from "../../services/platformApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";

export function SpeechAnalyticsPage() {
  const recorder = useAudioRecorder();
  const [transcript, setTranscript] = useState("");
  const [duration, setDuration] = useState(30);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<SpeechAnalyticsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const res = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (res.configured && res.transcript) {
        setTranscript(res.transcript);
        setDuration(Math.max(1, Math.round(recorder.durationSeconds)));
      } else {
        setError(res.setup_message || "Transcription unavailable.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAnalyze() {
    if (!transcript.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetchSpeechAnalytics({
        transcript: transcript.trim(),
        duration_seconds: recorder.durationSeconds || duration,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analytics failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Communication &amp; Speech Analytics</h1>
        <p className="mt-1 text-sm text-slate-600">
          Deep analysis of WPM, filler words, hedging language, repeated words, sentence length,
          pause risk, conciseness, and approximate issue timestamps.
        </p>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div className="flex flex-wrap gap-3 items-center">
          {!recorder.isRecording ? (
            <button
              type="button"
              onClick={recorder.startRecording}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white"
            >
              <Mic className="h-4 w-4" />
              Record Speech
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
              className="rounded-xl bg-brand-secondary px-4 py-2 text-xs font-semibold text-white"
            >
              Transcribe
            </button>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <label className="text-xs text-slate-600">Duration (s):</label>
            <input
              type="number"
              min={1}
              value={recorder.durationSeconds > 0 ? Math.round(recorder.durationSeconds) : duration}
              onChange={(e) => setDuration(Number(e.target.value) || 30)}
              className="w-20 rounded-xl border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>
        </div>

        <textarea
          rows={4}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Paste or record a speech transcript to analyze..."
          className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
        />

        <button
          type="button"
          onClick={handleAnalyze}
          disabled={busy || !transcript.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}
          Run Speech Analytics
        </button>
      </div>

      {data && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ScoreCard label="Conciseness" score={data.conciseness_score} accent="purple" />
            <ScoreCard label="Clarity Estimate" score={data.clarity_estimate} accent="sky" />
            <div className="rounded-2xl bg-white p-5 border border-slate-200">
              <p className="text-sm text-slate-600">Speaking Pace</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">{data.words_per_minute} WPM</p>
              <p className="text-xs text-slate-500 mt-1">Pause risk: {data.estimated_pause_risk}</p>
            </div>
            <div className="rounded-2xl bg-white p-5 border border-slate-200">
              <p className="text-sm text-slate-600">Fillers &amp; Hedging</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {data.filler_word_count} / {data.hedging_count}
              </p>
              <p className="text-xs text-slate-500 mt-1">Avg sentence: {data.avg_sentence_length} words</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3 text-sm">
            <h2 className="font-semibold text-slate-900">Detected Issues &amp; Approx. Timestamps</h2>
            {data.detected_issues.length === 0 ? (
              <p className="text-slate-500">Clean delivery — no fillers, hedging, or repetitions detected.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {data.detected_issues.map((issue, idx) => (
                  <div key={idx} className="rounded-xl bg-slate-50 p-3 border border-slate-200 flex justify-between">
                    <span>
                      <strong className="uppercase text-xs text-brand-secondary">{issue.type}</strong>:{" "}
                      &ldquo;{issue.phrase}&rdquo;
                    </span>
                    <span className="text-xs font-mono text-slate-600">
                      {issue.approx_timestamp_seconds !== null &&
                      issue.approx_timestamp_seconds !== undefined
                        ? `~${issue.approx_timestamp_seconds}s`
                        : `word #${issue.word_position}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
