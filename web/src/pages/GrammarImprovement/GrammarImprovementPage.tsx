import { useState } from "react";
import { BookOpenCheck, Loader2, Send } from "lucide-react";
import { analyzeGrammarText } from "../../services/aiApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";
import type { GrammarAnalysisResult } from "../../types/models";

const DAILY_EXERCISES = [
  {
    title: "Sentence Correction — Tense & Agreement",
    prompt: "Fix any grammar or phrasing issues in this sentence:",
    starter: "She don't have enough experience for working in software company since last two years.",
  },
  {
    title: "Vocabulary Upgrade — Professional Tone",
    prompt: "Rewrite this message for a hiring manager using clear, professional English:",
    starter: "I really want this job because I am very good at coding and I learn things super fast.",
  },
  {
    title: "Daily Practice Question",
    prompt: "Write 3-4 sentences explaining your biggest strength and give one example:",
    starter: "",
  },
];

export function GrammarImprovementPage() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [text, setText] = useState(DAILY_EXERCISES[0].starter);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GrammarAnalysisResult | null>(null);

  function selectExercise(idx: number) {
    setActiveIndex(idx);
    setText(DAILY_EXERCISES[idx].starter);
    setResult(null);
    setError(null);
  }

  async function handleCheckGrammar() {
    if (!text.trim()) {
      setError("Please enter or edit a sentence before checking.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await analyzeGrammarText({
        text: text.trim(),
        question: DAILY_EXERCISES[activeIndex].title,
        save_session: true,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Grammar check failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Grammar &amp; Vocabulary Improvement</h1>
        <p className="mt-1 text-sm text-slate-600">
          Practice sentence correction, professional vocabulary upgrades, and daily writing checks.
        </p>
      </div>

      {/* Exercise Selector */}
      <div className="grid gap-3 md:grid-cols-3">
        {DAILY_EXERCISES.map((ex, idx) => (
          <button
            key={ex.title}
            type="button"
            onClick={() => selectExercise(idx)}
            className={`text-left rounded-2xl p-4 border transition-colors ${
              activeIndex === idx
                ? "bg-indigo-50 border-brand-secondary/50 text-brand-primary"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-secondary">
              <BookOpenCheck className="h-4 w-4" />
              Exercise {idx + 1}
            </div>
            <p className="mt-1.5 text-sm font-semibold">{ex.title}</p>
          </button>
        ))}
      </div>

      {/* Editor Card */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <p className="text-sm font-medium text-slate-700">
          {DAILY_EXERCISES[activeIndex].prompt}
        </p>
        <textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type or revise your English response here..."
          className="w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
        />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleCheckGrammar}
            disabled={loading || !text.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {loading ? "Checking..." : "Analyze Grammar & Vocabulary"}
          </button>
        </div>
        {error && <StatusBanner variant="error" message={error} />}
      </div>

      {/* Output */}
      {result && (
        <div className="space-y-4">
          {!result.ai_configured && result.setup_message && (
            <StatusBanner
              variant="warning"
              title="AI Grammar Analyzer Not Configured"
              message={result.setup_message}
            />
          )}

          {result.ai_configured && (
            <div className="grid gap-6 lg:grid-cols-3">
              <ScoreCard
                label="Grammar Score"
                score={result.grammar_score}
                subtitle={result.session_id ? "Saved to progress history" : undefined}
                accent="purple"
              />

              <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 lg:col-span-2 space-y-4">
                {result.corrected_text && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-950">
                    <p className="text-xs font-semibold uppercase text-emerald-700 mb-1">
                      Corrected Version
                    </p>
                    {result.corrected_text}
                  </div>
                )}

                {result.errors.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-2">
                      Mistakes Identified
                    </h3>
                    <ul className="space-y-2 text-sm">
                      {result.errors.map((errItem, idx) => (
                        <li
                          key={idx}
                          className="rounded-xl bg-slate-50 p-3 border border-slate-200"
                        >
                          <span className="line-through text-rose-600">{errItem.original}</span>{" "}
                          &rarr;{" "}
                          <span className="font-semibold text-emerald-700">
                            {errItem.correction}
                          </span>
                          <p className="mt-1 text-xs text-slate-600">{errItem.explanation}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.vocabulary_suggestions.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-1.5">
                      Vocabulary Suggestions
                    </h3>
                    <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                      {result.vocabulary_suggestions.map((v, i) => (
                        <li key={i}>{v}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
