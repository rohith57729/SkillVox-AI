import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, GitCompareArrows, Loader2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { subscribeToPracticeSessions } from "../../services/firestoreService";
import { fetchComparison } from "../../services/advancedApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import type { ComparisonResult } from "../../types/advancedModels";
import type { PracticeSession } from "../../types/models";

export function ComparisonPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [prevId, setPrevId] = useState("");
  const [latestId, setLatestId] = useState("");
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeToPracticeSessions(user.uid, 30, setSessions);
  }, [user]);

  async function runComparison(saveSnapshot = false) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetchComparison({
        previousSessionId: prevId || undefined,
        latestSessionId: latestId || undefined,
        saveSnapshot,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to compare sessions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runComparison(false);
  }, []);

  const chartData =
    result?.metric_deltas.map((d) => ({
      metric: d.metric.replace(" (%)", ""),
      Previous: d.previous_value,
      Current: d.current_value,
    })) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Before-and-After Comparison</h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare earlier and latest practice sessions across speaking pace, filler words,
            grammar, and clarity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => runComparison(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-light"
        >
          <GitCompareArrows className="h-4 w-4" />
          Compare &amp; Save Snapshot
        </button>
      </div>

      {sessions.length >= 2 && (
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Baseline / Previous Session
            </label>
            <select
              value={prevId}
              onChange={(e) => setPrevId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Oldest Recent Session (Auto)</option>
              {sessions.map((s) => (
                <option key={s.sessionId} value={s.sessionId}>
                  [{s.type}] {s.question.slice(0, 60)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Latest / Current Session
            </label>
            <select
              value={latestId}
              onChange={(e) => setLatestId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Latest Session (Auto)</option>
              {sessions.map((s) => (
                <option key={s.sessionId} value={s.sessionId}>
                  [{s.type}] {s.question.slice(0, 60)}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {error && <StatusBanner variant="error" message={error} />}

      {loading ? (
        <div className="rounded-2xl bg-white p-12 text-center border border-slate-200">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-primary" />
        </div>
      ) : result && !result.has_enough_sessions ? (
        <StatusBanner variant="info" message={result.summary} />
      ) : result ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.metric_deltas.map((item) => (
              <div
                key={item.metric}
                className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    {item.metric}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                      item.improved ? "text-emerald-600" : "text-amber-600"
                    }`}
                  >
                    {item.improved ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowDownRight className="h-4 w-4" />
                    )}
                    {item.improvement_percent !== null && item.improvement_percent !== undefined
                      ? `${item.improvement_percent > 0 ? "+" : ""}${item.improvement_percent}%`
                      : `${item.delta > 0 ? "+" : ""}${item.delta}`}
                  </span>
                </div>
                <p className="mt-2 text-xl font-bold text-slate-900">
                  {item.previous_value} &rarr; {item.current_value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              Before vs. After Performance Chart
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Previous" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Current" fill="#6D28D9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
