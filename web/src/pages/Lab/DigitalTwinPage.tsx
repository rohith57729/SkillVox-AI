import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Brain, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { fetchDigitalTwin, type DigitalTwinData } from "../../services/labApiService";
import { StatusBanner } from "../../components/common/StatusBanner";

export function DigitalTwinPage() {
  const [twin, setTwin] = useState<DigitalTwinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadTwin(refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDigitalTwin(refresh);
      setTwin(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Digital Twin.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTwin(false);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Personal Communication Digital Twin
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            A dynamic coaching profile derived from your practice history to personalize future AI
            exercises and conversations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadTwin(true)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
        >
          <RefreshCw className="h-4 w-4" />
          Rebuild Profile
        </button>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {loading ? (
        <div className="rounded-2xl bg-white p-12 text-center border border-slate-200">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-primary" />
        </div>
      ) : twin ? (
        <div className="space-y-6">
          <StatusBanner variant="info" title="Privacy Safeguard" message={twin.privacy_note} />

          <div className="rounded-2xl bg-gradient-to-r from-brand-primary to-brand-secondary p-6 text-white space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-sky-200">
              <Brain className="h-4 w-4" />
              {twin.sessions_analyzed} Sessions Profiled &bull; Vocabulary: {twin.vocabulary_level}
            </div>
            <p className="text-base font-semibold">{twin.personalized_coach_directive}</p>
            <p className="text-xs text-sky-100">
              Avg Pace: {twin.average_wpm} WPM &bull; Avg Fillers/Session: {twin.filler_word_average}
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Strengths &amp; Focus Areas
              </h2>
              <p className="text-xs font-bold uppercase text-emerald-700">Strong Dimensions</p>
              <ul className="list-disc pl-5 text-sm text-slate-700">
                {(twin.strengths.length > 0 ? twin.strengths : ["Complete more sessions to establish strengths."]).map(
                  (s, i) => (
                    <li key={i}>{s}</li>
                  )
                )}
              </ul>
              <p className="text-xs font-bold uppercase text-amber-700 pt-2">Recurring Mistakes</p>
              <ul className="list-disc pl-5 text-sm text-slate-700">
                {(twin.repeated_mistakes.length > 0 ? twin.repeated_mistakes : ["No repeated mistakes flagged yet."]).map(
                  (m, i) => (
                    <li key={i}>{m}</li>
                  )
                )}
              </ul>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Personalized Next Activities
              </h2>
              {twin.recommended_activities.map((act, i) => (
                <div key={i} className="rounded-xl bg-slate-50 p-3.5 border border-slate-200">
                  <p className="font-semibold text-sm text-slate-900">{act.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{act.reason}</p>
                  <Link
                    to={act.route}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                  >
                    Open Activity <ArrowRight className="h-3.5 w-3.5" />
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
