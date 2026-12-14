import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, Loader2, RefreshCw } from "lucide-react";
import { fetchDigitalTwin, type DigitalTwinData } from "../../services/labApiService";
import { StatusBanner } from "../../components/common/StatusBanner";

const STATUS_BADGE = {
  strong: "bg-emerald-50 border-emerald-300 text-emerald-900",
  developing: "bg-amber-50 border-amber-300 text-amber-900",
  needs_attention: "bg-rose-50 border-rose-300 text-rose-900",
  no_data: "bg-slate-50 border-slate-200 text-slate-600",
} as const;

export function WeaknessHeatmapPage() {
  const [data, setData] = useState<DigitalTwinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDigitalTwin(refresh);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load weakness heatmap.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(false);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Communication Weakness Heatmap</h1>
          <p className="mt-1 text-sm text-slate-600">
            Visual skill matrix across pronunciation, grammar, vocabulary, fluency, listening,
            speaking speed, filler words, and answer structure.
          </p>
        </div>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh Heatmap
        </button>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {loading ? (
        <div className="rounded-2xl bg-white p-12 text-center border border-slate-200">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-primary" />
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* 8-Cell Heatmap Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.heatmap.map((cell) => (
              <div
                key={cell.dimension}
                className={`rounded-2xl border p-5 transition-all ${STATUS_BADGE[cell.status]}`}
              >
                <div className="flex items-center justify-between text-xs font-bold uppercase">
                  <span>{cell.dimension}</span>
                  <span>{cell.status.replace("_", " ")}</span>
                </div>
                <p className="mt-2 text-3xl font-extrabold">
                  {cell.status === "no_data" ? "—" : `${cell.score}%`}
                </p>
                <p className="mt-1 text-xs opacity-85">{cell.detail}</p>
                {cell.trend_delta !== 0 && (
                  <p className="mt-2 text-[11px] font-semibold">
                    Trend: {cell.trend_delta > 0 ? `+${cell.trend_delta}` : cell.trend_delta}%
                  </p>
                )}
              </div>
            ))}
          </div>

          {data.session_history_points.length > 0 && (
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
              <h2 className="text-base font-semibold text-slate-900 mb-4">
                Performance Changes Across Previous Sessions
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.session_history_points}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="overall" name="Overall" stroke="#0F2557" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="grammar" name="Grammar" stroke="#6D28D9" strokeWidth={2} />
                    <Line type="monotone" dataKey="fluency" name="Fluency" stroke="#38BDF8" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Recommended Personalized Exercises
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {data.recommended_activities.map((rec, i) => (
                <div key={i} className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                  <p className="font-semibold text-sm text-slate-900">{rec.title}</p>
                  <p className="text-xs text-slate-600 mt-1">{rec.reason}</p>
                  <Link
                    to={rec.route}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                  >
                    Launch Exercise <ArrowRight className="h-3.5 w-3.5" />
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
