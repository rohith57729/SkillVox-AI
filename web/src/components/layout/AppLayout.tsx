import { useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  Briefcase,
  ChevronRight,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sliders,
  Sparkles,
  UserCircle,
  X,
} from "lucide-react";
import { NAV_CATEGORIES, findCategoryByPath } from "../../config/navigation";
import { useAuth } from "../../context/AuthContext";

const PRIMARY_NAV = [
  { to: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/recent-activity", label: "Recent Activity", Icon: History },
  { to: "/interview", label: "Mock Interview", Icon: Briefcase },
  { to: "/reports", label: "Progress Reports", Icon: BarChart3 },
];

export function AppLayout() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeCategory = findCategoryByPath(location.pathname);
  const activeItem = activeCategory?.items.find((item) => item.to === location.pathname);
  const isInsideToolPage =
    Boolean(activeCategory) && location.pathname !== activeCategory?.hubPath;

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  const displayName = profile?.name || user?.displayName || user?.email || "Student";

  const navContent = (
    <div className="flex h-full w-full flex-col overflow-hidden bg-brand-primary text-white border-r border-white/10">
      <div className="flex shrink-0 items-center justify-between gap-2.5 px-5 py-4 border-b border-white/10">
        <Link
          to="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-secondary text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold tracking-tight leading-none text-white">SkillVox AI</p>
            <p className="text-[11px] text-sky-300 mt-1">Multilingual AI Coach</p>
          </div>
        </Link>
        {mobileOpen && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav
        aria-label="Sidebar Navigation"
        className="sidebar-scroll flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-1.5"
      >
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sky-300/80">
          Home
        </p>
        {PRIMARY_NAV.map((item) => {
          const isCurrent = location.pathname === item.to;
          const NavIcon = item.Icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] transition-all ${
                isCurrent
                  ? "bg-gradient-to-r from-sky-400/25 to-brand-secondary/35 text-white font-semibold border border-sky-300/35 shadow-sm"
                  : "text-slate-200 font-medium hover:bg-white/10 hover:text-white border border-transparent"
              }`}
            >
              <NavIcon className="h-4 w-4 text-sky-300" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sky-300/80">
          Modules
        </p>
        {NAV_CATEGORIES.map((category) => {
          const isSelected = activeCategory?.id === category.id;
          const CategoryIcon = category.Icon;

          return (
            <Link
              key={category.id}
              to={category.hubPath}
              onClick={() => setMobileOpen(false)}
              aria-current={isSelected ? "page" : undefined}
              className={`group flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-3 text-left transition-all ${
                isSelected
                  ? "bg-gradient-to-r from-sky-400/25 to-brand-secondary/35 text-white font-semibold border border-sky-300/35 shadow-sm"
                  : "text-slate-200 font-medium hover:bg-white/10 hover:text-white border border-transparent"
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    isSelected
                      ? "bg-sky-400/20 text-sky-200"
                      : "bg-white/5 text-sky-300/85 group-hover:bg-white/10 group-hover:text-white"
                  }`}
                >
                  <CategoryIcon className="h-4 w-4" />
                </span>
                <span className="text-[13.5px] leading-snug whitespace-nowrap">
                  {category.title}
                </span>
              </span>
              <ChevronRight
                className={`h-4 w-4 shrink-0 transition-transform ${
                  isSelected
                    ? "text-sky-200 translate-x-0.5"
                    : "text-slate-400 group-hover:text-white group-hover:translate-x-0.5"
                }`}
              />
            </Link>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-4 space-y-2.5">
        <div className="rounded-xl bg-white/5 px-3 py-2">
          <p className="truncate text-sm font-medium text-white">{displayName}</p>
          <p className="truncate text-xs text-slate-300">
            {profile?.careerGoal || "Communication Learner"}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <Link
            to="/profile"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center gap-1 rounded-lg bg-white/5 px-2 py-1.5 text-slate-200 hover:bg-white/15"
          >
            <UserCircle className="h-3.5 w-3.5" />
            Profile
          </Link>
          <Link
            to="/language-preferences"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center gap-1 rounded-lg bg-white/5 px-2 py-1.5 text-slate-200 hover:bg-white/15"
          >
            <Sliders className="h-3.5 w-3.5" />
            Lang
          </Link>
          <Link
            to="/settings"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center gap-1 rounded-lg bg-white/5 px-2 py-1.5 text-slate-200 hover:bg-white/15"
          >
            <Settings className="h-3.5 w-3.5" />
            Settings
          </Link>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="hidden lg:flex lg:w-72 lg:shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{navContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur px-4 py-3 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-600 min-w-0">
              <span className="font-medium truncate">
                SkillVox AI &bull;{" "}
                {activeCategory ? activeCategory.title : "Multilingual Communication Training Platform"}
              </span>
              {activeItem && isInsideToolPage && (
                <span className="hidden md:inline text-slate-400 truncate">
                  / {activeItem.label}
                </span>
              )}
            </div>
          </div>
          <span className="hidden sm:inline-flex shrink-0 items-center rounded-full bg-sky-50 px-3 py-1 text-xs font-medium text-brand-primary border border-sky-200">
            Skill Level: {profile?.skillLevel ?? "beginner"}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {isInsideToolPage && activeCategory && (
            <div className="mb-5">
              <Link
                to={activeCategory.hubPath}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-brand-primary border border-slate-200 shadow-sm hover:border-brand-secondary hover:text-brand-secondary transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to {activeCategory.title} Overview
              </Link>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
