import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  subscribeToInterviewSessions,
  subscribeToPracticeSessions,
} from "../../services/firestoreService";
import { ScoreCard } from "../../components/common/ScoreCard";
import type { InterviewSession, PracticeSession } from "../../types/models";

function toDate(value: unknown): Date {
  if (value && typeof value === "object" && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (value instanceof Date) return value;
  return new Date();
}

export function ProgressReportPage() {
  const { user, progress } = useAuth();
  const [range, setRange] = useState<"weekly" | "monthly">("weekly");
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [interviews, setInterviews] = useState<InterviewSession[]>([]);

  useEffect(() => {
    if (!user) return;
    const unsubPractice = subscribeToPracticeSessions(user.uid, 50, setSessions);
    const unsubInterviews = subscribeToInterviewSessions(user.uid, 20, setInterviews);
    return () => {
      unsubPractice();
      unsubInterviews();
    };
  }, [user]);

  const filteredSessions = useMemo(() => {
    const days = range === "weekly" ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return sessions.filter((s) => toDate(s.createdAt).getTime() >= cutoff);
  }, [range, sessions]);

  const trendData = useMemo(() => {
    return [...filteredSessions]
      .reverse()
      .map((s, idx) => {
        const score =
          s.scores?.overall ?? s.scores?.grammar ?? s.scores?.fluency ?? 0;
        return {
          label: `#${idx + 1} (${toDate(s.createdAt).toLocaleDateString()})`,
          overall: Math.round(score),
          grammar: Math.round(s.scores?.grammar ?? score),
          fluency: Math.round(s.scores?.fluency ?? score),
        };
      });
  }, [filteredSessions]);

  const skillBreakdown = useMemo(
    () => [
      { skill: "Grammar", score: Math.round(progress?.grammarScore ?? 0) },
      { skill: "Fluency", score: Math.round(progress?.fluencyScore ?? 0) },
      { skill: "Vocabulary", score: Math.round(progress?.vocabularyScore ?? 0) },
      { skill: "Clarity", score: Math.round(progress?.clarityScore ?? 0) },
    ],
    [progress]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Progress Report</h1>
          <p className="mt-1 text-sm text-slate-600">
            Communication score history, speaking &amp; grammar analytics, and practice logs.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200">
          {(["weekly", "monthly"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setRange(option)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold capitalize transition-colors ${
                range === option
                  ? "bg-brand-primary text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ScoreCard label="Overall Score" score={progress?.overallScore ?? 0} accent="navy" />
        <ScoreCard label="Speaking Fluency" score={progress?.fluencyScore ?? 0} accent="purple" />
        <ScoreCard label="Grammar Score" score={progress?.grammarScore ?? 0} accent="sky" />
        <ScoreCard label="Vocabulary Score" score={progress?.vocabularyScore ?? 0} accent="emerald" />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Score History ({range === "weekly" ? "Last 7 Days" : "Last 30 Days"})
          </h2>
          {trendData.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 p-6">
              <BarChart3 className="h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm text-slate-600">
                No sessions recorded in this {range} window yet.
              </p>
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="overall"
                    name="Overall"
                    stroke="#0F2557"
                    strokeWidth={2.5}
                  />
                  <Line
                    type="monotone"
                    dataKey="grammar"
                    name="Grammar"
                    stroke="#6D28D9"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Skill Breakdown
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="skill" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="score" fill="#6D28D9" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Practice History Table */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Practice History ({filteredSessions.length}) &amp; Mock Interviews ({interviews.length})
        </h2>
        {filteredSessions.length === 0 ? (
          <p className="text-sm text-slate-500">
            Complete speaking, grammar, or mock interview exercises to build your report.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Module</th>
                  <th className="py-2.5 pr-4">Prompt</th>
                  <th className="py-2.5 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSessions.map((session) => (
                  <tr key={session.sessionId}>
                    <td className="py-3 pr-4 whitespace-nowrap text-xs text-slate-500">
                      {toDate(session.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 pr-4 uppercase text-xs font-semibold text-brand-secondary">
                      {session.type}
                    </td>
                    <td className="py-3 pr-4 text-slate-800 max-w-md truncate">
                      {session.question}
                    </td>
                    <td className="py-3 text-right font-bold text-brand-primary">
                      {Math.round(
                        session.scores?.overall ?? session.scores?.grammar ?? 0
                      )}
                      %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
