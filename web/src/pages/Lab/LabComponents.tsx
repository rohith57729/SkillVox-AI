import { Loader2, Mic, Square } from "lucide-react";
import { ScoreCard } from "../../components/common/ScoreCard";
import { StatusBanner } from "../../components/common/StatusBanner";
import type { LabReportData } from "../../services/labApiService";

export function LabReportPanel({ report }: { report: LabReportData }) {
  return (
    <div className="space-y-4">
      {!report.ai_configured && report.setup_message && (
        <StatusBanner variant="warning" message={report.setup_message} />
      )}
      {report.overall_score !== null && report.overall_score !== undefined && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ScoreCard label="Overall Score" score={report.overall_score} accent="navy" />
          {Object.entries(report.scores).map(([k, v]) => (
            <ScoreCard
              key={k}
              label={k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
              score={v}
              accent="purple"
            />
          ))}
        </div>
      )}
      {report.speaking_metrics && (
        <div className="rounded-2xl bg-white p-5 border border-slate-200 text-sm">
          <strong>Delivery Metrics:</strong> {report.speaking_metrics.duration_seconds}s &bull;{" "}
          {report.speaking_metrics.words_per_minute} WPM &bull;{" "}
          {report.speaking_metrics.filler_word_count} filler words &mdash;{" "}
          {report.speaking_metrics.pacing_feedback}
        </div>
      )}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4 text-sm">
        {report.summary && <p className="text-slate-800 leading-relaxed">{report.summary}</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {report.strengths.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase text-emerald-700 mb-1.5">Strengths</p>
              <ul className="list-disc pl-5 space-y-1 text-slate-700">
                {report.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}
          {(report.weaknesses.length > 0 || report.suggestions.length > 0) && (
            <div>
              <p className="text-xs font-bold uppercase text-amber-700 mb-1.5">
                Improvements &amp; Next Steps
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-700">
                {[...report.weaknesses, ...report.suggestions].map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {report.suggested_answers.length > 0 && (
          <div className="rounded-xl bg-indigo-50 p-4 border border-indigo-200 space-y-1">
            <p className="text-xs font-bold uppercase text-brand-primary">
              Suggested Stronger Responses
            </p>
            {report.suggested_answers.map((ans, i) => (
              <p key={i} className="text-slate-800">
                &bull; {ans}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function LabVoiceControls({
  isRecording,
  durationSeconds,
  hasAudio,
  transcribing,
  onStart,
  onStop,
  onTranscribe,
}: {
  isRecording: boolean;
  durationSeconds: number;
  hasAudio: boolean;
  transcribing: boolean;
  onStart: () => void;
  onStop: () => void;
  onTranscribe: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!isRecording ? (
        <button
          type="button"
          onClick={onStart}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Mic className="h-3.5 w-3.5" />
          Voice Input
        </button>
      ) : (
        <button
          type="button"
          onClick={onStop}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Square className="h-3.5 w-3.5" />
          Stop ({durationSeconds.toFixed(1)}s)
        </button>
      )}
      {hasAudio && !isRecording && (
        <button
          type="button"
          onClick={onTranscribe}
          disabled={transcribing}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-brand-secondary"
        >
          {transcribing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Transcribe Voice
        </button>
      )}
    </div>
  );
}
