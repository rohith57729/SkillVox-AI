import { useEffect, useState, type ChangeEvent } from "react";
import { FileText, Loader2, Mic, Send, Square, Upload } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  evaluateResumeInterview,
  fetchResumeInterviewHistory,
  prepareResumeInterview,
} from "../../services/advancedApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";
import type { ResumeEvaluateResult, ResumePrepareResult } from "../../types/advancedModels";

export function ResumeInterviewPage() {
  const recorder = useAudioRecorder();

  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState<ResumePrepareResult | null>(null);

  const [activeIdx, setActiveIdx] = useState(0);
  const [answersMap, setAnswersMap] = useState<Record<number, { text: string; duration: number }>>({});
  const [transcribing, setTranscribing] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<ResumeEvaluateResult | null>(null);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchResumeInterviewHistory()
      .then(setHistory)
      .catch(() => {});
  }, []);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setResumeFile(file);
    setError(null);
  }

  async function handlePrepare() {
    if (!resumeFile) {
      setError("Please select a PDF or DOCX resume file.");
      return;
    }
    if (jobDescription.trim().length < 15) {
      setError("Please paste the target job description (at least 15 characters).");
      return;
    }
    setError(null);
    setPreparing(true);
    setPrepared(null);
    setEvaluation(null);
    setAnswersMap({});
    setActiveIdx(0);
    try {
      const res = await prepareResumeInterview(resumeFile, jobDescription.trim());
      setPrepared(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process resume.");
    } finally {
      setPreparing(false);
    }
  }

  async function handleTranscribeActive() {
    if (!recorder.audioBlob) return;
    setError(null);
    setTranscribing(true);
    try {
      const res = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (!res.configured) {
        setError(res.setup_message || "Speech-to-text is not configured.");
      } else if (res.transcript) {
        setAnswersMap((prev) => ({
          ...prev,
          [activeIdx]: { text: res.transcript || "", duration: recorder.durationSeconds },
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setTranscribing(false);
    }
  }

  async function handleEvaluateAll() {
    if (!prepared) return;
    const filled = prepared.questions
      .map((q, idx) => {
        const entry = answersMap[idx];
        if (!entry || !entry.text.trim()) return null;
        return {
          question: q.question,
          answer_transcript: entry.text.trim(),
          duration_seconds: entry.duration || 0,
          expected_points: q.expected_points,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (filled.length === 0) {
      setError("Answer at least one generated interview question before evaluating.");
      return;
    }

    setError(null);
    setEvaluating(true);
    try {
      const res = await evaluateResumeInterview({
        job_description: jobDescription.trim(),
        resume_skills: prepared.candidate_profile?.skills ?? [],
        answers: filled,
      });
      setEvaluation(res);
      fetchResumeInterviewHistory().then(setHistory).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Interview evaluation failed.");
    } finally {
      setEvaluating(false);
    }
  }

  const currentQuestion = prepared?.questions[activeIdx];
  const currentAnswer = answersMap[activeIdx]?.text ?? "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Resume &amp; Job Description Interview Simulator
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload your PDF or DOCX resume and target job description to generate role-specific mock
          interview questions and voice evaluations.
        </p>
      </div>

      {/* Upload & JD Card */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Resume File (.pdf or .docx, max 5 MB)
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm font-medium text-slate-700 hover:border-brand-secondary">
              <Upload className="h-5 w-5 text-brand-secondary" />
              <span>{resumeFile ? resumeFile.name : "Choose PDF or DOCX resume"}</span>
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label htmlFor="jd-text" className="block text-sm font-medium text-slate-700 mb-2">
              Target Job Description
            </label>
            <textarea
              id="jd-text"
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the role responsibilities, required skills, and qualifications..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-brand-secondary focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handlePrepare}
            disabled={preparing}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60"
          >
            {preparing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            {preparing ? "Parsing Resume & Generating Questions..." : "Generate Tailored Interview"}
          </button>
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {prepared && (
        <div className="space-y-6">
          {!prepared.ai_configured && prepared.setup_message && (
            <StatusBanner variant="warning" message={prepared.setup_message} />
          )}

          {prepared.candidate_profile && (
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Extracted Resume Profile ({prepared.extracted_characters} characters parsed)
              </h2>
              <p className="text-sm text-slate-700">{prepared.candidate_profile.experience_summary}</p>
              <div className="flex flex-wrap gap-2">
                {prepared.candidate_profile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-brand-secondary"
                  >
                    {skill}
                  </span>
                ))}
              </div>
              {prepared.candidate_profile.skill_gaps.length > 0 && (
                <p className="text-xs text-amber-800">
                  <strong>Potential JD Gaps to Address:</strong>{" "}
                  {prepared.candidate_profile.skill_gaps.join(", ")}
                </p>
              )}
            </div>
          )}

          {prepared.questions.length > 0 && currentQuestion && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 space-y-2">
                <h3 className="px-2 text-sm font-semibold text-slate-900">Generated Questions</h3>
                {prepared.questions.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`w-full text-left rounded-xl p-3 text-xs transition-colors ${
                      idx === activeIdx
                        ? "bg-indigo-50 border border-brand-secondary/40 text-brand-primary"
                        : "hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <span className="font-bold uppercase text-brand-secondary">
                      Q{idx + 1} &bull; {q.focus_area}
                    </span>
                    <p className="mt-1 line-clamp-2 font-medium text-sm">{q.question}</p>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4 lg:col-span-2">
                <span className="text-xs font-bold uppercase text-brand-secondary">
                  Question {activeIdx + 1} of {prepared.questions.length} &bull;{" "}
                  {currentQuestion.focus_area}
                </span>
                <h3 className="text-lg font-bold text-slate-900">{currentQuestion.question}</h3>

                <div className="flex flex-wrap gap-3">
                  {!recorder.isRecording ? (
                    <button
                      type="button"
                      onClick={recorder.startRecording}
                      className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
                    >
                      <Mic className="h-4 w-4" />
                      Record Voice Answer
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={recorder.stopRecording}
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
                    >
                      <Square className="h-4 w-4" />
                      Stop ({recorder.durationSeconds.toFixed(1)}s)
                    </button>
                  )}

                  {recorder.audioBlob && !recorder.isRecording && (
                    <button
                      type="button"
                      onClick={handleTranscribeActive}
                      disabled={transcribing}
                      className="inline-flex items-center gap-2 rounded-xl bg-brand-secondary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {transcribing && <Loader2 className="h-4 w-4 animate-spin" />}
                      Transcribe to Answer
                    </button>
                  )}
                </div>

                <textarea
                  rows={5}
                  value={currentAnswer}
                  onChange={(e) =>
                    setAnswersMap((prev) => ({
                      ...prev,
                      [activeIdx]: {
                        text: e.target.value,
                        duration: prev[activeIdx]?.duration ?? recorder.durationSeconds,
                      },
                    }))
                  }
                  placeholder="Type or voice-transcribe your answer for this role-specific question..."
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-brand-secondary focus:outline-none"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleEvaluateAll}
                    disabled={evaluating}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60"
                  >
                    {evaluating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {evaluating ? "Generating Report..." : "Evaluate Interview Answers"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {evaluation && (
        <div className="space-y-4">
          {!evaluation.ai_configured && evaluation.setup_message && (
            <StatusBanner variant="warning" message={evaluation.setup_message} />
          )}
          {evaluation.overall_score !== null && evaluation.overall_score !== undefined && (
            <ScoreCard label="Resume Interview Overall Score" score={evaluation.overall_score} />
          )}
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">Detailed Interview Report</h3>
            <p className="text-sm text-slate-700">{evaluation.overall_feedback}</p>
            {evaluation.answer_evaluations.map((item, idx) => (
              <div key={idx} className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-2">
                <p className="font-semibold text-sm text-slate-900">{item.question}</p>
                <p className="text-xs text-slate-600">
                  Relevance: {item.relevance_score}% &bull; Clarity: {item.clarity_score}% &bull;
                  Completeness: {item.completeness_score}% &bull; Communication:{" "}
                  {item.communication_score}%
                </p>
                <p className="text-sm text-slate-700">{item.feedback}</p>
                {item.missing_points.length > 0 && (
                  <p className="text-xs text-amber-800">
                    Missing points: {item.missing_points.join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Saved Resume Interview Reports ({history.length})
          </h3>
          <div className="divide-y divide-slate-100 text-sm">
            {history.map((item, idx) => (
              <div key={idx} className="py-2.5 flex justify-between gap-4">
                <span className="truncate text-slate-700">
                  {String(item.jobDescriptionSnippet || "Resume Interview")}
                </span>
                <span className="font-bold text-brand-primary shrink-0">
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
