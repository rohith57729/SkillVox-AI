import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { StatusBanner } from "../../components/common/StatusBanner";
import type { SkillLevel } from "../../types/models";

interface AuthPortalPageProps {
  initialMode?: "login" | "register";
}

const HIGHLIGHTS = [
  "Real-time speaking, pronunciation & grammar AI feedback",
  "Resume-based interviews, group discussions & salary negotiation",
  "Multilingual communication coaching synced with Firebase",
];

export function AuthPortalPage({ initialMode = "login" }: AuthPortalPageProps) {
  const { user, loading, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">(initialMode);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Sign up state
  const [name, setName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [education, setEducation] = useState("");
  const [careerGoal, setCareerGoal] = useState("");
  const [skillLevel, setSkillLevel] = useState<SkillLevel>("beginner");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function switchMode(nextMode: "login" | "register") {
    setError(null);
    setMode(nextMode);
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!loginEmail.trim() || !loginPassword) {
      setError("Please enter both your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(loginEmail.trim(), loginPassword);
      navigate("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please check your credentials."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (regPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: regEmail.trim(),
        password: regPassword,
        education: education.trim(),
        careerGoal: careerGoal.trim(),
        skillLevel,
      });
      navigate("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Registration failed. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-brand-primary" />
        <p className="text-sm text-slate-600">Loading your SkillVox workspace...</p>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-5xl grid overflow-hidden rounded-3xl bg-white shadow-xl border border-slate-200 lg:grid-cols-12">
        {/* Left Branding Panel */}
        <div className="bg-gradient-to-br from-brand-primary via-navy to-brand-secondary p-8 text-white flex flex-col justify-between lg:col-span-5 sm:p-10">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-sky-200">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <span className="text-lg font-bold tracking-tight block leading-none">
                  SkillVox AI
                </span>
                <span className="text-[11px] text-sky-200">
                  Communication Skill Improvement System
                </span>
              </div>
            </div>

            <h1 className="mt-8 text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              Speak Clearly. Interview Confidently.
            </h1>
            <p className="mt-3 text-sm text-slate-200 leading-relaxed">
              Sign in or create your free account to unlock your personalized AI communication
              dashboard, speaking practice, and career interview simulators.
            </p>

            <ul className="mt-6 space-y-3">
              {HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-sky-100">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-300 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15 flex items-center justify-between text-xs text-sky-200">
            <span>Students &amp; Job Seekers</span>
            <Link to="/landing" className="font-semibold text-white hover:underline">
              Explore Platform &rarr;
            </Link>
          </div>
        </div>

        {/* Right Login / Sign Up Panel */}
        <div className="p-6 sm:p-10 lg:col-span-7 flex flex-col justify-center">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                mode === "login"
                  ? "bg-white text-brand-primary shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                mode === "register"
                  ? "bg-white text-brand-primary shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="mt-5">
              <StatusBanner variant="error" message={error} />
            </div>
          )}

          {mode === "login" ? (
            <div className="mt-6">
              <h2 className="text-xl font-bold text-slate-900">Welcome back</h2>
              <p className="mt-1 text-sm text-slate-600">
                Sign in with your account to open your dashboard.
              </p>

              <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs font-medium text-brand-secondary hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60 transition-colors"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? "Signing in..." : "Login to Dashboard"}
                </button>
              </form>

              <p className="mt-5 text-center text-sm text-slate-600">
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className="font-semibold text-brand-secondary hover:underline"
                >
                  Create an account
                </button>
              </p>
            </div>
          ) : (
            <div className="mt-6">
              <h2 className="text-xl font-bold text-slate-900">Create your account</h2>
              <p className="mt-1 text-sm text-slate-600">
                Sign up once — your progress syncs across Web and Android.
              </p>

              <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
                      Full Name *
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Rohit Kumar"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-skillLevel"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Current Skill Level
                    </label>
                    <select
                      id="reg-skillLevel"
                      value={skillLevel}
                      onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                      Email Address *
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="student@example.com"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Password * (min 6 chars)
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-education"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Education
                    </label>
                    <input
                      id="reg-education"
                      type="text"
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      placeholder="B.Tech Computer Science"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-careerGoal"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Career Goal
                    </label>
                    <input
                      id="reg-careerGoal"
                      type="text"
                      value={careerGoal}
                      onChange={(e) => setCareerGoal(e.target.value)}
                      placeholder="Software Engineer"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60 transition-colors"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? "Creating account..." : "Sign Up & Go to Dashboard"}
                </button>
              </form>

              <p className="mt-5 text-center text-sm text-slate-600">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="font-semibold text-brand-secondary hover:underline"
                >
                  Login
                </button>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
