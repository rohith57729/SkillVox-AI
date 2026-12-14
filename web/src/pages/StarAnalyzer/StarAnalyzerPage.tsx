import { useEffect, useState } from "react";
import { CheckCircle2, Layers, Loader2, Send, XCircle } from "lucide-react";
import { analyzeStarAnswer, fetchStarHistory } from "../../services/advancedApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";
import type { StarAnalysisResult } from "../../types/advancedModels";

const STAR_STARTER_QUESTIONS = [
  "Tell me about a time you solved a difficult problem under a tight deadline.",
  "Describe a situation where you had to work with a difficult teammate.",
  "Share an example of when you took ownership of a mistake and fixed it.",
];

export function StarAnalyzerPage() {
  const [question, setQuestion] = useState(STAR_STARTER_QUESTIONS[0]);
  const [answerText, setAnswerText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<StarAnalysisResult | null>(null);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStarHistory().then(setHistory).catch(() => {});
  }, []);

  async function handleAnalyze() {
    if (answerText.trim().length < 10) {
      setError("Please enter your interview answer (at least 10 characters).");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await analyzeStarAnswer({
        question: question.trim(),
        answer_text: answerText.trim(),
      });
      setResult(res);
      fetchStarHistory().then(setHistory).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze STAR structure.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Answer Structure Analyzer (STAR)</h1>
        <p className="mt-1 text-sm text-slate-600">
          Evaluate behavioral interview answers across Situation, Task, Action, and Result, spot
          missing sections, and compare original vs. structured phrasing side by side.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div>
          <label htmlFor="star-q" className="block text-sm font-medium text-slate-700 mb-1.5">
            Interview Question
          </label>
          <input
            id="star-q"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {STAR_STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuestion(q)}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-200"
              >
                {q.slice(0, 48)}...
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="star-a" className="block text-sm font-medium text-slate-700 mb-1.5">
            Your Interview Answer
          </label>
          <textarea
            id="star-a"
            rows={5}
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            placeholder="Paste or type your interview answer here..."
            className="w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-brand-secondary focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {loading ? "Analyzing Structure..." : "Analyze STAR Structure"}
          </button>
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {result && (
        <div className="space-y-6">
          {!result.ai_configured && result.setup_message && (
            <StatusBanner variant="warning" message={result.setup_message} />
          )}

          {result.overall_score !== null && result.overall_score !== undefined && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <ScoreCard label="STAR Overall" score={result.overall_score} accent="navy" />
              {(["situation", "task", "action", "result"] as const).map((key) => {
                const sec = result.sections[key];
                return (
                  <div
                    key={key}
                    className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold capitalize text-slate-800">{key}</span>
                      {sec?.present ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-500" />
                      )}
                    </div>
                    <p className="mt-1 text-2xl font-bold text-slate-900">
                      {Math.round(sec?.score ?? 0)}%
                    </p>
                    <p className="mt-1 text-xs text-slate-600">{sec?.feedback}</p>
                  </div>
                );
              })}
            </div>
          )}

          {result.missing_sections.length > 0 && (
            <StatusBanner
              variant="warning"
              title="Missing STAR Sections"
              message={`Add stronger detail for: ${result.missing_sections.join(", ")}.`}
            />
          )}

          {result.improved_answer && (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
                <h3 className="text-sm font-bold uppercase text-slate-500 mb-2">
                  Original Answer
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {result.original_answer}
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50 p-6 shadow-sm border border-emerald-200">
                <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase text-emerald-800 mb-2">
                  <Layers className="h-4 w-4" />
                  Structured STAR Improvement
                </h3>
                <p className="text-sm text-emerald-950 leading-relaxed whitespace-pre-line">
                  {result.improved_answer}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Saved STAR Analyses ({history.length})
          </h3>
          <div className="divide-y divide-slate-100 text-sm">
            {history.map((item, i) => (
              <div key={i} className="py-2.5 flex justify-between gap-4">
                <span className="truncate text-slate-700">{String(item.question || "")}</span>
                <span className="font-bold text-brand-primary">
                  {Math.round(Number(item.overallScore || 0))}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
