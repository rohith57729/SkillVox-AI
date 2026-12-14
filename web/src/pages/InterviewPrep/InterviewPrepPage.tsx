import { useEffect, useState } from "react";
import { Briefcase, Loader2, Mic, Send, Square } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import {
  evaluateInterviewResponse,
  fetchInterviewQuestions,
  transcribeAudioBlob,
} from "../../services/aiApiService";
import { subscribeToInterviewSessions } from "../../services/firestoreService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";
import type {
  InterviewEvaluationResult,
  InterviewQuestionItem,
  InterviewSession,
} from "../../types/models";

const FALLBACK_QUESTIONS: InterviewQuestionItem[] = [
  {
    id: "tech-1",
    category: "technical",
    question:
      "Explain a challenging technical bug you debugged recently and how you identified the root cause.",
    focus_area: "Problem Solving & Technical Clarity",
  },
  {
    id: "hr-1",
    category: "hr",
    question:
      "Tell me about a time you received critical feedback and how you applied it.",
    focus_area: "Growth Mindset & Self-Awareness",
  },
  {
    id: "gen-1",
    category: "general",
    question:
      "Introduce yourself in 60 seconds, highlighting your background, strengths, and goals.",
    focus_area: "Elevator Pitch & Confidence",
  },
];

export function InterviewPrepPage() {
  const { user } = useAuth();
  const recorder = useAudioRecorder();

  const [category, setCategory] = useState<"all" | "technical" | "hr" | "general">("all");
  const [questions, setQuestions] = useState<InterviewQuestionItem[]>(FALLBACK_QUESTIONS);
  const [selectedQuestion, setSelectedQuestion] = useState<InterviewQuestionItem>(
    FALLBACK_QUESTIONS[0]
  );
  const [answerText, setAnswerText] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<InterviewEvaluationResult | null>(null);
  const [history, setHistory] = useState<InterviewSession[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchInterviewQuestions(category)
      .then((items) => {
        if (items.length > 0) {
          setQuestions(items);
          setSelectedQuestion(items[0]);
        }
      })
      .catch(() => {
        const filtered =
          category === "all"
            ? FALLBACK_QUESTIONS
            : FALLBACK_QUESTIONS.filter((q) => q.category === category);
        setQuestions(filtered);
        if (filtered[0]) setSelectedQuestion(filtered[0]);
      });
  }, [category]);

  useEffect(() => {
    if (!user) return;
    return subscribeToInterviewSessions(user.uid, 5, setHistory);
  }, [user]);

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setError(null);
    setTranscribing(true);
    try {
      const res = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (!res.configured) {
        setError(res.setup_message || "Speech-to-text is not configured.");
      } else if (res.transcript) {
        setAnswerText(res.transcript);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setTranscribing(false);
    }
  }

  async function handleEvaluate() {
    if (!answerText.trim()) {
      setError("Please record/transcribe or enter your interview answer.");
      return;
    }
    setError(null);
    setEvaluating(true);
    try {
      const res = await evaluateInterviewResponse({
        category: selectedQuestion.category,
        question: selectedQuestion.question,
        answer_transcript: answerText.trim(),
        duration_seconds: recorder.durationSeconds,
        save_session: true,
      });
      setEvaluation(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setEvaluating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Interview Preparation</h1>
        <p className="mt-1 text-sm text-slate-600">
          Practice Technical, HR, and General mock interviews with AI-generated feedback.
        </p>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {(["all", "technical", "hr", "general"] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setCategory(cat);
              setEvaluation(null);
            }}
            className={`rounded-xl px-4 py-2 text-xs font-semibold uppercase tracking-wide transition-colors ${
              category === cat
                ? "bg-brand-primary text-white"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {cat === "hr" ? "HR" : cat}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Question List */}
        <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 space-y-2 lg:col-span-1">
          <h2 className="px-2 py-1 text-sm font-semibold text-slate-900">Select Question</h2>
          {questions.map((item) => {
            const active = item.id === selectedQuestion?.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedQuestion(item);
                  setEvaluation(null);
                  setError(null);
                }}
                className={`w-full text-left rounded-xl p-3 text-sm transition-colors ${
                  active
                    ? "bg-indigo-50 border border-brand-secondary/40 text-brand-primary"
                    : "hover:bg-slate-50 text-slate-700"
                }`}
              >
                <span className="text-[10px] font-bold uppercase text-brand-secondary">
                  {item.category} &bull; {item.focus_area}
                </span>
                <p className="mt-1 font-medium line-clamp-2">{item.question}</p>
              </button>
            );
          })}
        </div>

        {/* Mock Interview Workspace */}
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-5 lg:col-span-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold uppercase text-brand-secondary">
              <Briefcase className="h-3.5 w-3.5" />
              {selectedQuestion.category} Interview
            </span>
            <h2 className="mt-3 text-lg font-bold text-slate-900">{selectedQuestion.question}</h2>
            <p className="mt-1 text-xs text-slate-500">Focus: {selectedQuestion.focus_area}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            {!recorder.isRecording ? (
              <button
                type="button"
                onClick={recorder.startRecording}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-navy-light"
              >
                <Mic className="h-4 w-4" />
                Record Answer
              </button>
            ) : (
              <button
                type="button"
                onClick={recorder.stopRecording}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                <Square className="h-4 w-4" />
                Stop ({recorder.durationSeconds.toFixed(1)}s)
              </button>
            )}

            {recorder.audioBlob && !recorder.isRecording && (
              <button
                type="button"
                onClick={handleTranscribe}
                disabled={transcribing}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-secondary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {transcribing && <Loader2 className="h-4 w-4 animate-spin" />}
                Transcribe Audio
              </button>
            )}
          </div>

          <div>
            <label htmlFor="interview-answer" className="block text-sm font-medium text-slate-700">
              Your Interview Answer
            </label>
            <textarea
              id="interview-answer"
              rows={5}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Use the STAR method (Situation, Task, Action, Result)..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={handleEvaluate}
                disabled={evaluating || !answerText.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-50"
              >
                {evaluating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {evaluating ? "Evaluating..." : "Submit Mock Interview Answer"}
              </button>
            </div>
          </div>

          {error && <StatusBanner variant="error" message={error} />}
        </div>
      </div>

      {/* Feedback Section */}
      {evaluation && (
        <div className="space-y-4">
          {!evaluation.ai_configured && evaluation.setup_message && (
            <StatusBanner
              variant="warning"
              title="AI Interview Evaluator Not Configured"
              message={evaluation.setup_message}
            />
          )}

          {evaluation.scores && (
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <ScoreCard label="Overall" score={evaluation.scores.overall} accent="navy" />
              <ScoreCard label="Relevance" score={evaluation.scores.relevance} accent="purple" />
              <ScoreCard label="Clarity" score={evaluation.scores.clarity} accent="sky" />
              <ScoreCard label="Fluency" score={evaluation.scores.fluency} accent="emerald" />
              <ScoreCard label="Grammar" score={evaluation.scores.grammar} accent="sky" />
              <ScoreCard label="Vocabulary" score={evaluation.scores.vocabulary} accent="navy" />
            </div>
          )}

          {evaluation.ai_configured && (
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
              <h3 className="text-lg font-semibold text-slate-900">Mock Interview Feedback</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-emerald-700 mb-2">
                    Strengths
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                    {evaluation.strengths.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-amber-700 mb-2">
                    Areas to Improve
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                    {evaluation.improvements.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
              {evaluation.sample_better_answer && (
                <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 text-sm text-slate-800">
                  <p className="text-xs font-semibold uppercase text-brand-primary mb-1">
                    Sample High-Impact Answer
                  </p>
                  {evaluation.sample_better_answer}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Past Interview Sessions */}
      {history.length > 0 && (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Saved Mock Interview History
          </h3>
          <div className="divide-y divide-slate-100">
            {history.map((item) => (
              <div
                key={item.interviewId}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase text-brand-secondary">
                    {item.category}
                  </span>
                  <p className="truncate font-medium text-slate-900">
                    {item.questions[0] || "Mock Interview"}
                  </p>
                </div>
                <span className="font-bold text-brand-primary shrink-0">
                  {Math.round(item.overallScore)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
