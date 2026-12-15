import { useEffect, useState } from "react";
import { Clock, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { subscribeToPracticeSessions } from "../../services/firestoreService";
import { StatusBanner } from "../../components/common/StatusBanner";
import type { PracticeSession } from "../../types/models";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "communication", label: "Communication" },
  { id: "live_recording", label: "Live Recording" },
  { id: "grammar", label: "Grammar" },
  { id: "interview", label: "Interview" },
];

export function RecentActivityPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<PracticeSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToPracticeSessions(
      user.uid,
      50,
      (items) => {
        setSessions(items);
        setError(null);
      },
      (err) => setError(err.message)
    );
    return unsub;
  }, [user]);

  const filtered =
    filter === "all"
      ? sessions
      : sessions.filter((s) => s.type.toLowerCase().includes(filter));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Recent Activity</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review your recent Live Voice Recordings, Speaking Practice, Interviews, and Grammar sessions.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
              filter === f.id
                ? "bg-brand-primary text-white border-brand-primary"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-12 text-center">
          <Clock className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            No activity recorded for this filter yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Complete a Live Voice Recording, Speaking Practice, Interview, or Grammar session to see it here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => {
            const score = s.scores?.overall ?? s.scores?.grammar;
            return (
              <button
                key={s.sessionId}
                type="button"
                onClick={() => setSelected(s)}
                className="w-full text-left rounded-2xl bg-white p-5 shadow-sm border border-slate-200 hover:border-brand-secondary transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-brand-secondary">
                    {s.type}
                  </span>
                  <p className="font-semibold text-slate-900 truncate">
                    {s.question || "Practice Session"}
                  </p>
                  {s.transcribedText && (
                    <p className="text-xs text-slate-600 line-clamp-2">{s.transcribedText}</p>
                  )}
                </div>
                <div className="shrink-0 rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-bold text-brand-primary">
                  {typeof score === "number" ? `${Math.round(score)}%` : "Saved"}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-brand-secondary">
                  {selected.type}
                </span>
                <h2 className="mt-2 text-lg font-bold text-slate-900">
                  {selected.question || "Practice Session"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1.5">Response / Transcript</p>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 max-h-60 overflow-y-auto whitespace-pre-wrap">
                {selected.transcribedText || "No transcript recorded for this session."}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
