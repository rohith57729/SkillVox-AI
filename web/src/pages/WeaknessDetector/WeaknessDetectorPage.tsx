import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, Loader2, RefreshCw } from "lucide-react";
import { fetchWeaknessReport } from "../../services/advancedApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";
import type { WeaknessReport } from "../../types/advancedModels";

export function WeaknessDetectorPage() {
  const [report, setReport] = useState<WeaknessReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadReport(refresh = false) {
    setError(null);
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await fetchWeaknessReport(refresh);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load weakness report.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadReport(false);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Communication Weakness Detector</h1>
          <p className="mt-1 text-sm text-slate-600">
            Detects recurring grammar, fluency, and filler-word patterns across your sessions and
            recommends targeted drills.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadReport(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60"
        >
          {refreshing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Refresh Analysis
        </button>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {loading ? (
        <div className="rounded-2xl bg-white p-12 text-center border border-slate-200">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-primary" />
          <p className="mt-3 text-sm text-slate-600">Analyzing your session patterns...</p>
        </div>
      ) : report ? (
        <div className="space-y-6">
          {report.setup_message && (
            <StatusBanner variant="info" title="AI Enrichment Notice" message={report.setup_message} />
          )}

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
            <div className="flex items-center gap-2 text-brand-secondary text-xs font-bold uppercase">
              <Activity className="h-4 w-4" />
              Cross-Session Diagnostic ({report.sessions_analyzed} Sessions)
            </div>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">{report.summary}</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-4">
              <ScoreCard label="Grammar Avg" score={report.average_scores.grammar ?? 0} accent="sky" />
              <ScoreCard label="Fluency Avg" score={report.average_scores.fluency ?? 0} accent="purple" />
              <div className="rounded-2xl bg-slate-50 p-5 border border-slate-200">
                <p className="text-sm font-medium text-slate-600">Average Pace</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{report.average_wpm} WPM</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-5 border border-slate-200">
                <p className="text-sm font-medium text-slate-600">Total Fillers</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{report.total_filler_words}</p>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">Repeated Mistakes Detected</h2>
              {report.repeated_mistakes.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No recurring mistakes flagged across your recorded sessions yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {report.repeated_mistakes.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200 text-sm"
                    >
                      <div>
                        <span className="text-[11px] font-bold uppercase text-brand-secondary">
                          {item.category.replace("_", " ")} &bull; {item.severity}
                        </span>
                        <p className="font-medium text-slate-800">{item.pattern}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200">
                        {item.occurrences}x
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Strengths &amp; Weaknesses</h2>
              <div>
                <p className="text-xs font-bold uppercase text-emerald-700 mb-1.5">Strengths</p>
                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                  {(report.strengths.length > 0 ? report.strengths : ["Keep practicing to establish strengths."]).map(
                    (s, i) => (
                      <li key={i}>{s}</li>
                    )
                  )}
                </ul>
              </div>
              <div>
                <p className="text-xs font-bold uppercase text-amber-700 mb-1.5">Focus Areas</p>
                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                  {(report.weaknesses.length > 0 ? report.weaknesses : ["No major weaknesses flagged."]).map(
                    (w, i) => (
                      <li key={i}>{w}</li>
                    )
                  )}
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Recommended Exercises</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {report.recommended_exercises.map((ex, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-slate-50 p-4 border border-slate-200 flex flex-col justify-between gap-3"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase text-brand-secondary">
                      Target: {ex.target_weakness}
                    </span>
                    <h3 className="mt-1 font-semibold text-slate-900">{ex.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{ex.description}</p>
                  </div>
                  <Link
                    to={ex.module_route}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary hover:underline"
                  >
                    Start Exercise <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
