import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Brain,
  DollarSign,
  Grid,
  GraduationCap,
  Headphones,
  Swords,
  Timer,
  Trash2,
  Users,
} from "lucide-react";
import { deleteLabReport, fetchLabReports } from "../../services/labApiService";

const LAB_MODULES = [
  {
    to: "/lab/debate",
    title: "AI Debate Arena",
    description: "Debate opposite AI stances across categories with rebuttal & logic scoring.",
    Icon: Swords,
  },
  {
    to: "/lab/impromptu",
    title: "60-Second Impromptu Challenge",
    description: "10s prep + 60s timed speaking drill with fluency, grammar & speed feedback.",
    Icon: Timer,
  },
  {
    to: "/lab/listening",
    title: "Active Listening Trainer",
    description: "Listen to spoken passages and answer comprehension MCQs + open questions.",
    Icon: Headphones,
  },
  {
    to: "/lab/viva",
    title: "AI Viva & Academic Simulator",
    description: "Defend your project or subject in front of an AI college examiner.",
    Icon: GraduationCap,
  },
  {
    to: "/lab/digital-twin",
    title: "Personal Communication Digital Twin",
    description: "Adaptive coaching profile built from your real patterns (no voice cloning).",
    Icon: Brain,
  },
  {
    to: "/lab/salary-negotiation",
    title: "AI Salary Negotiation Simulator",
    description: "Practice counteroffers, benefits & expectations with an HR hiring manager.",
    Icon: DollarSign,
  },
  {
    to: "/lab/workplace-meeting",
    title: "Virtual Workplace Meeting",
    description: "Practice updates & teamwork with AI Manager, Teammate, and Client Lead.",
    Icon: Users,
  },
  {
    to: "/lab/weakness-heatmap",
    title: "Communication Weakness Heatmap",
    description: "8-skill color-coded visual heatmap updated automatically after each session.",
    Icon: Grid,
  },
];

export function AdvancedLabHubPage() {
  const [reports, setReports] = useState<Array<Record<string, unknown>>>([]);

  function loadReports() {
    fetchLabReports()
      .then((res) => setReports(res.reports))
      .catch(() => {});
  }

  useEffect(() => {
    loadReports();
  }, []);

  async function handleDelete(reportId: string) {
    await deleteLabReport(reportId);
    loadReports();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Advanced Communication Lab</h1>
        <p className="mt-1 text-sm text-slate-600">
          8 specialized AI simulations, adaptive diagnostics, and real-time coaching labs for
          students and job seekers.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {LAB_MODULES.map(({ to, title, description, Icon }) => (
          <Link
            key={to}
            to={to}
            className="group rounded-2xl bg-white p-5 shadow-sm border border-slate-200 hover:border-brand-secondary transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-brand-secondary">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-3 font-semibold text-slate-900 group-hover:text-brand-secondary">
                {title}
              </h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{description}</p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-primary">
              Launch Lab <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        ))}
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-3">
          Saved Lab Reports ({reports.length})
        </h2>
        {reports.length === 0 ? (
          <p className="text-sm text-slate-500">
            Complete any Advanced Communication Lab session to review its saved report here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 text-sm">
            {reports.map((rep) => {
              const rid = String(rep.reportId || "");
              return (
                <div key={rid} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase text-brand-secondary">
                      {String(rep.module || "lab")}
                    </span>
                    <p className="font-medium text-slate-900 truncate">
                      {String(rep.title || "Lab Session")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-bold text-brand-primary">
                      {Math.round(Number(rep.overallScore || 0))}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(rid)}
                      className="text-rose-600 hover:text-rose-700 p-1"
                      title="Delete report"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
