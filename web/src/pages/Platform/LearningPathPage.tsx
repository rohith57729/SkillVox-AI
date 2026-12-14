import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Compass, Loader2 } from "lucide-react";
import { fetchLearningPath } from "../../services/platformApiService";
import { StatusBanner } from "../../components/common/StatusBanner";

export function LearningPathPage() {
  const [plan, setPlan] = useState<Awaited<ReturnType<typeof fetchLearningPath>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchLearningPath()
      .then(setPlan)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load coach plan."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          AI Communication Coach &amp; Personalized Learning Path
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Adaptive lesson roadmap, weekly summary, and next-step recommendation tailored to your
          SkillVox progress.
        </p>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {loading ? (
        <div className="rounded-2xl bg-white p-12 text-center border border-slate-200">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-primary" />
        </div>
      ) : plan ? (
        <div className="space-y-6">
          {plan.setup_message && <StatusBanner variant="info" message={plan.setup_message} />}

          <div className="rounded-2xl bg-gradient-to-r from-brand-primary to-brand-secondary p-6 text-white space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-sky-200">
              <Compass className="h-4 w-4" />
              Adaptive Level: {plan.current_level}
            </div>
            <h2 className="text-xl font-bold">Weekly Coach Summary</h2>
            <p className="text-sm text-slate-100 leading-relaxed">{plan.weekly_summary}</p>
            <div className="pt-2">
              <Link
                to={plan.recommended_next_route}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950"
              >
                Recommended Next: {plan.recommended_next_title}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {plan.lessons.map((lesson) => (
              <div
                key={lesson.id}
                className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 flex flex-col justify-between gap-3"
              >
                <div>
                  <span className="text-[11px] font-bold uppercase text-brand-secondary">
                    {lesson.difficulty}
                  </span>
                  <h3 className="mt-1 font-semibold text-slate-900">{lesson.title}</h3>
                  <p className="mt-1 text-xs text-slate-600">{lesson.reason}</p>
                </div>
                <Link
                  to={lesson.module_route}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                >
                  Open Lesson <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
