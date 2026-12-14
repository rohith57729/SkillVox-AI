import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  AudioWaveform,
  BookOpenCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  Mic,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { subscribeToPracticeSessions } from "../../services/firestoreService";
import { fetchBackendStatus } from "../../services/aiApiService";
import { ScoreCard } from "../../components/common/ScoreCard";
import { StatusBanner } from "../../components/common/StatusBanner";
import type { BackendSystemStatus, PracticeSession } from "../../types/models";

const QUICK_ACTIONS = [
  {
    to: "/practice",
    title: "AI Speaking Practice",
    subtitle: "Answer prompts by voice & get real-time feedback",
    Icon: Mic,
  },
  {
    to: "/interview",
    title: "Mock Interview",
    subtitle: "Practice Technical, HR & General interview rounds",
    Icon: Briefcase,
  },
  {
    to: "/pronunciation",
    title: "Pronunciation Drill",
    subtitle: "Record target phrases & compare accuracy",
    Icon: Volume2,
  },
  {
    to: "/grammar",
    title: "Grammar & Vocabulary",
    subtitle: "Correct sentences & upgrade word choices",
    Icon: BookOpenCheck,
  },
];

export function DashboardPage() {
  const { user, profile, progress } = useAuth();
  const [recentSessions, setRecentSessions] = useState<PracticeSession[]>([]);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<BackendSystemStatus | null>(null);
  const [backendOffline, setBackendOffline] = useState(false);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToPracticeSessions(
      user.uid,
      5,
      (items) => {
        setRecentSessions(items);
        setSessionsError(null);
      },
      (err) => setSessionsError(err.message)
    );
    return unsub;
  }, [user]);

  useEffect(() => {
    fetchBackendStatus()
      .then((status) => {
        setBackendStatus(status);
        setBackendOffline(false);
      })
      .catch(() => {
        setBackendOffline(true);
      });
  }, []);

  const firstName = (profile?.name || user?.displayName || "Learner").split(" ")[0];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-primary to-brand-secondary p-6 text-white shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
          Student &amp; Job Seeker Dashboard
        </p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Welcome back, {firstName}</h1>
        <p className="mt-1.5 text-sm text-slate-200">
          Goal: {profile?.careerGoal || "Build confident real-time communication skills"} &bull;{" "}
          {progress?.completedSessions ?? 0} completed sessions
        </p>
      </div>

      {/* Backend / AI Readiness Notice */}
      {backendOffline && (
        <StatusBanner
          variant="warning"
          title="AI Backend Not Running Locally"
          message="Your Firebase Auth and Firestore sync are active, but the Python FastAPI backend at VITE_AI_BACKEND_URL is unreachable. Start backend uvicorn on port 8000 for live AI analysis."
        />
      )}
      {backendStatus && !backendStatus.services.llm_analysis?.configured && (
        <StatusBanner
          variant="info"
          title="AI API Key Needed for Live Scoring"
          message={backendStatus.services.llm_analysis.detail}
        />
      )}

      {/* Score Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ScoreCard
          label="Overall Communication"
          score={progress?.overallScore ?? 0}
          subtitle="Combined average across modules"
          accent="navy"
        />
        <ScoreCard
          label="Speaking Fluency"
          score={progress?.fluencyScore ?? 0}
          subtitle="Pace, flow & filler control"
          accent="purple"
        />
        <ScoreCard
          label="Grammar Performance"
          score={progress?.grammarScore ?? 0}
          subtitle="Sentence accuracy & structure"
          accent="sky"
        />
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Completed Sessions</span>
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {progress?.completedSessions ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Synced in real time via Firestore</p>
        </div>
      </div>

      {/* Quick Practice Actions */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-3">Start Practicing</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_ACTIONS.map(({ to, title, subtitle, Icon }) => (
            <Link
              key={to}
              to={to}
              className="group rounded-2xl bg-white p-5 shadow-sm border border-slate-200 hover:border-brand-secondary transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-brand-secondary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3 font-semibold text-slate-900 group-hover:text-brand-secondary">
                  {title}
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{subtitle}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-primary">
                Open module
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Live Voice Recording Studio Callout */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-sky-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-brand-primary">
            <AudioWaveform className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">
              Live Voice Recording &amp; Real-Time Speech Analysis
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Start/Pause/Resume recording with live audio waveform, real-time transcription,
              replay, mistake highlights, and Before vs After tracking.
            </p>
          </div>
        </div>
        <Link
          to="/live-recording"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-light transition-colors shrink-0"
        >
          Open Live Recording
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Advanced Communication Lab Callout */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-indigo-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-brand-secondary">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Advanced Communication Lab (8 AI Modules)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              AI Debate Arena, 60s Impromptu Challenge, Active Listening, AI Viva Simulator, Digital
              Twin, Salary Negotiation, Workplace Meeting &amp; Weakness Heatmap.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            to="/lab/weakness-heatmap"
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Weakness Heatmap
          </Link>
          <Link
            to="/lab"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-navy-light"
          >
            Open Lab Hub
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Recent Activities */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Recent Activities</h2>
          <Link
            to="/reports"
            className="text-xs font-semibold text-brand-secondary hover:underline"
          >
            View full report
          </Link>
        </div>

        {sessionsError && <StatusBanner variant="error" message={sessionsError} />}

        {recentSessions.length === 0 ? (
          <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-8 text-center">
            <Clock className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700">No practice sessions yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Complete an AI Speaking, Grammar, or Interview session to see your history here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentSessions.map((session) => (
              <div
                key={session.sessionId}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-brand-secondary">
                    {session.type}
                  </span>
                  <p className="mt-1 truncate text-sm font-medium text-slate-900">
                    {session.question}
                  </p>
                  <p className="truncate text-xs text-slate-500">{session.transcribedText}</p>
                </div>
                <div className="shrink-0 text-right">
                  <span className="text-sm font-bold text-brand-primary">
                    {typeof session.scores?.overall === "number"
                      ? `${Math.round(session.scores.overall)}%`
                      : typeof session.scores?.grammar === "number"
                        ? `${Math.round(session.scores.grammar)}%`
                        : "Saved"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
