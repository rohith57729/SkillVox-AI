import { useState } from "react";
import { Loader2, Mic, RefreshCw, RotateCcw, Send, Square } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import {
  analyzeCommunicationAnswer,
  transcribeAudioBlob,
} from "../../services/aiApiService";
import { uploadUserAudio } from "../../services/firestoreService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";
import type { CommunicationAnalysisResult } from "../../types/models";

const COMMUNICATION_PROMPTS = [
  "Describe a project or assignment you are proud of and explain your role in its success.",
  "Explain a complex concept from your field of study so a 10-year-old could understand it.",
  "How do you handle tight deadlines when multiple important tasks compete for your attention?",
  "Tell me about a skill you taught yourself recently and why it mattered to your career goals.",
  "Describe a situation where clear communication prevented a misunderstanding in your team.",
  "Where do you see yourself growing professionally over the next three years?",
];

export function CommunicationPracticePage() {
  const { user } = useAuth();
  const recorder = useAudioRecorder();

  const [promptIndex, setPromptIndex] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CommunicationAnalysisResult | null>(null);

  const currentPrompt = COMMUNICATION_PROMPTS[promptIndex];

  function handleNextQuestion() {
    setPromptIndex((prev) => (prev + 1) % COMMUNICATION_PROMPTS.length);
    setResult(null);
    setError(null);
    setStatusMessage(null);
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) {
      setError("Record an audio answer first before transcribing.");
      return;
    }
    setError(null);
    setStatusMessage(null);
    setTranscribing(true);

    try {
      const stt = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (!stt.configured) {
        setStatusMessage(
          stt.setup_message ||
            "Speech-to-text provider is not configured on the backend. You can type or paste your answer below to analyze it."
        );
      } else if (stt.transcript) {
        setTranscript(stt.transcript);
        setStatusMessage(`Transcribed via ${stt.provider ?? "speech service"}.`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach transcription service."
      );
    } finally {
      setTranscribing(false);
    }
  }

  async function handleAnalyze() {
    if (!transcript.trim()) {
      setError("Please transcribe your recording or type your spoken response first.");
      return;
    }
    setError(null);
    setStatusMessage(null);
    setAnalyzing(true);

    try {
      let audioPath: string | null = null;
      if (user && recorder.audioBlob) {
        try {
          audioPath = await uploadUserAudio(user.uid, recorder.audioBlob, "communication");
        } catch {
          // Storage upload is optional if Storage rules are not yet deployed
        }
      }

      const analysis = await analyzeCommunicationAnswer({
        question: currentPrompt,
        transcript: transcript.trim(),
        duration_seconds: recorder.durationSeconds,
        audio_storage_path: audioPath,
        save_session: true,
      });

      setResult(analysis);
      if (analysis.session_id) {
        setStatusMessage("Analysis complete and saved to your Firestore progress report.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to analyze response."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Communication Practice</h1>
        <p className="mt-1 text-sm text-slate-600">
          Record your answer using the microphone, transcribe it, and receive real-time speaking,
          grammar, and vocabulary feedback.
        </p>
      </div>

      {/* Prompt Card */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-secondary">
            Practice Prompt #{promptIndex + 1}
          </span>
          <button
            type="button"
            onClick={handleNextQuestion}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            New Question
          </button>
        </div>
        <p className="mt-3 text-lg font-semibold text-slate-900">{currentPrompt}</p>

        {/* Recorder Controls */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {!recorder.isRecording ? (
            <button
              type="button"
              onClick={recorder.startRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light transition-colors"
            >
              <Mic className="h-4 w-4" />
              Start Recording
            </button>
          ) : (
            <button
              type="button"
              onClick={recorder.stopRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 transition-colors"
            >
              <Square className="h-4 w-4" />
              Stop Recording ({recorder.durationSeconds.toFixed(1)}s)
            </button>
          )}

          {recorder.audioBlob && !recorder.isRecording && (
            <>
              <button
                type="button"
                onClick={handleTranscribe}
                disabled={transcribing}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-secondary px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                {transcribing && <Loader2 className="h-4 w-4 animate-spin" />}
                {transcribing ? "Transcribing..." : "Convert Speech to Text"}
              </button>
              <button
                type="button"
                onClick={() => {
                  recorder.resetRecording();
                  setResult(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </>
          )}
        </div>

        {recorder.error && (
          <div className="mt-4">
            <StatusBanner variant="error" message={recorder.error} />
          </div>
        )}

        {recorder.audioUrl && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-3 border border-slate-200">
            <audio controls src={recorder.audioUrl} className="h-9" />
            <span className="text-xs font-medium text-slate-600">
              Recorded duration: {recorder.durationSeconds.toFixed(1)} seconds
            </span>
          </div>
        )}

        {/* Transcript Editor */}
        <div className="mt-6">
          <label htmlFor="transcript" className="block text-sm font-medium text-slate-700">
            Speech Transcript (auto-filled after transcription, or type to test)
          </label>
          <textarea
            id="transcript"
            rows={4}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Your transcribed answer will appear here..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
          />
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || !transcript.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-50"
            >
              {analyzing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {analyzing ? "Analyzing..." : "Analyze Communication"}
            </button>
          </div>
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {statusMessage && <StatusBanner variant="info" message={statusMessage} />}

      {/* Analysis Results */}
      {result && (
        <div className="space-y-6">
          {!result.ai_configured && result.setup_message && (
            <StatusBanner
              variant="warning"
              title="AI Scoring Not Configured"
              message={result.setup_message}
            />
          )}

          {/* Deterministic Speaking Metrics */}
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">Speaking Metrics</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                <p className="text-xs text-slate-500">Speaking Duration</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {result.speaking_metrics.duration_seconds}s
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                <p className="text-xs text-slate-500">Speaking Pace</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {result.speaking_metrics.words_per_minute} WPM
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                <p className="text-xs text-slate-500">Word Count</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {result.speaking_metrics.word_count}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                <p className="text-xs text-slate-500">Filler Words</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {result.speaking_metrics.filler_word_count}
                </p>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-600">{result.speaking_metrics.pacing_feedback}</p>
            {result.speaking_metrics.filler_words_found.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">
                Detected fillers: {result.speaking_metrics.filler_words_found.join(", ")}
              </p>
            )}
          </div>

          {result.scores && (
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <ScoreCard label="Overall" score={result.scores.overall} accent="navy" />
              <ScoreCard label="Grammar" score={result.scores.grammar} accent="sky" />
              <ScoreCard label="Fluency" score={result.scores.fluency} accent="purple" />
              <ScoreCard label="Vocabulary" score={result.scores.vocabulary} accent="emerald" />
              <ScoreCard label="Clarity" score={result.scores.clarity} accent="sky" />
              <ScoreCard label="Relevance" score={result.scores.relevance} accent="navy" />
            </div>
          )}

          {result.ai_configured && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
                <h3 className="text-base font-semibold text-slate-900">
                  Improved Phrasing &amp; Grammar Corrections
                </h3>
                {result.corrected_text && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-950">
                    <p className="text-xs font-semibold uppercase text-emerald-700 mb-1">
                      Suggested Improved Version
                    </p>
                    {result.corrected_text}
                  </div>
                )}
                {result.grammar_errors.length === 0 ? (
                  <p className="text-sm text-slate-600">No major grammar mistakes detected.</p>
                ) : (
                  <ul className="space-y-2.5 text-sm">
                    {result.grammar_errors.map((errItem, idx) => (
                      <li key={idx} className="rounded-xl bg-slate-50 p-3 border border-slate-200">
                        <p>
                          <span className="line-through text-rose-600">{errItem.original}</span>{" "}
                          &rarr;{" "}
                          <span className="font-semibold text-emerald-700">
                            {errItem.correction}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-slate-600">{errItem.explanation}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
                <h3 className="text-base font-semibold text-slate-900">
                  Vocabulary &amp; Improvement Tips
                </h3>
                {result.vocabulary_suggestions.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-2">
                      Vocabulary Suggestions
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                      {result.vocabulary_suggestions.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.recommendations.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-2">
                      Actionable Recommendations
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                      {result.recommendations.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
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
