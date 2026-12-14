import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Briefcase,
  CheckCircle2,
  Mic,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

const FEATURES = [
  {
    title: "Real-Time AI Speaking Coach",
    description:
      "Record answers to curated prompts, convert speech to text, and get instant grammar, pacing, and filler-word feedback.",
    Icon: Mic,
  },
  {
    title: "Mock Interview Preparation",
    description:
      "Practice Technical, HR, and General interview rounds with structured AI scoring and sample stronger answers.",
    Icon: Briefcase,
  },
  {
    title: "Pronunciation & Fluency Practice",
    description:
      "Compare spoken words against target phrases and track articulation, clarity, and speaking rate.",
    Icon: Volume2,
  },
  {
    title: "Grammar & Vocabulary Builder",
    description:
      "Fix sentence structure mistakes, upgrade everyday phrasing, and complete daily communication exercises.",
    Icon: BookOpenCheck,
  },
  {
    title: "Visual Progress Analytics",
    description:
      "Monitor weekly and monthly gains across grammar, fluency, vocabulary, and clarity with real-time Firebase sync.",
    Icon: BarChart3,
  },
];

const STEPS = [
  {
    step: "01",
    title: "Create Your Profile",
    text: "Sign up with your education background, career goal, and current communication level.",
  },
  {
    step: "02",
    title: "Speak & Practice Daily",
    text: "Use your microphone for speaking drills, mock interviews, pronunciation checks, and grammar exercises.",
  },
  {
    step: "03",
    title: "Review AI Insights & Sync",
    text: "Receive detailed feedback and track your scores across web and native Android in real time.",
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold text-brand-primary">SkillVox AI</span>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-navy-light transition-colors"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-brand-primary hover:bg-slate-100 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-navy-light transition-colors"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-brand-primary via-navy to-brand-secondary text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-xs font-medium text-sky-200 border border-white/15">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Based Real-Time Communication Skill Improvement
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Speak Clearly. Interview Confidently. Grow Every Day.
            </h1>
            <p className="mt-5 text-lg text-slate-200 leading-relaxed">
              Built for students and job seekers to practice spoken English, mock interviews,
              pronunciation, and grammar with AI-powered feedback and real-time progress tracking.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to={user ? "/dashboard" : "/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-sky-300 transition-colors shadow-sm"
              >
                {user ? "Go to Dashboard" : "Create Free Account"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  Sign In
                </Link>
              )}
            </div>

            <div className="mt-10 flex flex-wrap gap-6 text-sm text-sky-100">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-300" />
                Real-Time Firebase Sync
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-300" />
                Speech-to-Text &amp; Pacing Metrics
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-300" />
                Web + Native Android Companion
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Everything You Need to Master Professional Communication
          </h2>
          <p className="mt-3 text-slate-600">
            Targeted modules designed to improve fluency, grammar accuracy, interview readiness, and
            pronunciation clarity.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ title, description, Icon }) => (
            <div
              key={title}
              className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 hover:border-brand-secondary/40 transition-colors"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-brand-secondary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white border-y border-slate-200">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
            How It Works
          </h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl bg-slate-50 p-6 border border-slate-200"
              >
                <span className="text-xs font-bold tracking-widest text-brand-secondary uppercase">
                  Step {item.step}
                </span>
                <h3 className="mt-2 text-lg font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="py-8 text-center text-xs text-slate-500">
        SkillVox AI &bull; Final-Year Project: AI-Based Real-Time Communication Skill Improvement
        System
      </footer>
    </div>
  );
}
