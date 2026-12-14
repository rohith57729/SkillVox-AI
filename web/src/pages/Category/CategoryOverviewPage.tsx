import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { NAV_CATEGORIES } from "../../config/navigation";

export function CategoryOverviewPage() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const category = NAV_CATEGORIES.find((cat) => cat.id === categoryId && cat.id !== "lab");

  if (!category) {
    return <Navigate to="/dashboard" replace />;
  }

  const CategoryIcon = category.Icon;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-brand-primary to-brand-secondary p-6 text-white shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-sky-200">
            <CategoryIcon className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
              Module Overview &bull; {category.items.length} Tools
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{category.title}</h1>
            <p className="mt-1.5 text-sm text-sky-100 max-w-2xl leading-relaxed">
              {category.description}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {category.items.map(({ to, label, description, Icon }) => (
          <Link
            key={to}
            to={to}
            className="group rounded-2xl bg-white p-5 shadow-sm border border-slate-200 hover:border-brand-secondary hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-brand-secondary group-hover:bg-brand-secondary group-hover:text-white transition-colors">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-3.5 text-base font-semibold text-slate-900 group-hover:text-brand-secondary transition-colors">
                {label}
              </h2>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{description}</p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary group-hover:text-brand-secondary transition-colors">
              Open {label} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
