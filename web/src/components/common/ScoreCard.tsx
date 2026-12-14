interface ScoreCardProps {
  label: string;
  score: number | null | undefined;
  subtitle?: string;
  accent?: "navy" | "purple" | "sky" | "emerald";
}

const BAR_COLORS = {
  navy: "bg-brand-primary",
  purple: "bg-brand-secondary",
  sky: "bg-sky-500",
  emerald: "bg-emerald-500",
};

export function ScoreCard({
  label,
  score,
  subtitle,
  accent = "navy",
}: ScoreCardProps) {
  const numeric = typeof score === "number" ? Math.max(0, Math.min(100, score)) : null;

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-slate-600">{label}</span>
        <span className="text-2xl font-bold text-slate-900">
          {numeric !== null ? `${Math.round(numeric)}%` : "—"}
        </span>
      </div>
      <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${BAR_COLORS[accent]}`}
          style={{ width: `${numeric ?? 0}%` }}
        />
      </div>
      {subtitle && <p className="mt-2 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}
