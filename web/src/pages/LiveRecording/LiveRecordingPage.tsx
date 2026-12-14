import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AudioWaveform,
  Award,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  Flame,
  GitCompareArrows,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ScoreCard } from "../../components/common/ScoreCard";
import { StatusBanner } from "../../components/common/StatusBanner";
import { useAuth } from "../../context/AuthContext";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  deleteStorageFile,
  uploadLiveRecordingAudio,
} from "../../services/firestoreService";
import {
  analyzeLiveRecordingSession,
  deleteLiveRecordingSession,
  fetchLiveRecordingHistory,
  fetchLiveRecordingTopics,
  type LiveAnalysisResult,
  type LiveBeforeAfter,
  type LiveTopicCategory,
} from "../../services/liveRecordingApiService";

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEFAULT_TOPICS: Record<LiveTopicCategory, string[]> = {
  interviews: [
    "Tell me about yourself, your technical strengths, and the role you are targeting.",
    "Describe a challenging bug or project problem you solved and what impact it made.",
    "Tell me about a time you received critical feedback and how you improved from it.",
  ],
  presentations: [
    "Deliver a 60-second elevator pitch for your final-year project or startup idea.",
    "Explain a complex technical concept in clear language for a non-technical audience.",
    "Present the business value and architecture of an application you built recently.",
  ],
  debates: [
    "Should AI coding assistants be allowed in university exams and technical interviews?",
    "Remote work vs hybrid office collaboration: which builds stronger early-career teams?",
    "Should soft skills carry equal weight to technical skills in engineering hiring?",
  ],
  general: [
    "Speak for 45-60 seconds about a habit or skill that transformed your productivity.",
    "Describe how clear communication helped prevent a misunderstanding in a team.",
    "Share your short-term learning goals for the next 90 days and how you track progress.",
  ],
};

const CATEGORY_LABELS: Array<{ id: LiveTopicCategory; label: string }> = [
  { id: "interviews", label: "Interviews" },
  { id: "presentations", label: "Presentations" },
  { id: "debates", label: "Debates" },
  { id: "general", label: "General Speaking" },
];

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds * 10) % 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export function LiveRecordingPage() {
  const { user } = useAuth();
  const recorder = useAudioRecorder();

  const [topicsMap, setTopicsMap] = useState<Record<LiveTopicCategory, string[]>>(DEFAULT_TOPICS);
  const [category, setCategory] = useState<LiveTopicCategory>("interviews");
  const [topic, setTopic] = useState<string>(DEFAULT_TOPICS.interviews[0]);

  const [finalTranscript, setFinalTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [liveSttSupported, setLiveSttSupported] = useState(true);
  const [liveSttNote, setLiveSttNote] = useState<string | null>(null);

  const [transcribing, setTranscribing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<LiveAnalysisResult | null>(null);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [beforeAfter, setBeforeAfter] = useState<LiveBeforeAfter | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldListenRef = useRef(false);
  const autoTranscribedBlobRef = useRef<Blob | null>(null);

  const combinedTranscript = useMemo(() => {
    return [finalTranscript.trim(), interimTranscript.trim()].filter(Boolean).join(" ").trim();
  }, [finalTranscript, interimTranscript]);

  async function refreshHistory() {
    setLoadingHistory(true);
    try {
      const res = await fetchLiveRecordingHistory();
      setHistory(res.recordings);
      setBeforeAfter(res.before_after);
    } catch {
      // Non-fatal if backend offline on initial load
    } finally {
      setLoadingHistory(false);
    }
  }

  useEffect(() => {
    fetchLiveRecordingTopics()
      .then((res) => {
        if (res.categories) {
          setTopicsMap(res.categories);
          setTopic((prev) => prev || res.categories.interviews?.[0] || DEFAULT_TOPICS.interviews[0]);
        }
      })
      .catch(() => {});
    void refreshHistory();
  }, []);

  function startSpeechRecognition() {
    const WinSpeech = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Ctor = WinSpeech.SpeechRecognition || WinSpeech.webkitSpeechRecognition;
    if (!Ctor) {
      setLiveSttSupported(false);
      setLiveSttNote(
        "Browser live speech streaming is unavailable here — audio will be transcribed cleanly via Gemini AI when you stop."
      );
      return;
    }
    try {
      const recog = new Ctor();
      recog.continuous = true;
      recog.interimResults = true;
      recog.lang = "en-US";

      recog.onresult = (event) => {
        let addedFinal = "";
        let currentInterim = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const chunk = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            addedFinal += ` ${chunk}`;
          } else {
            currentInterim += ` ${chunk}`;
          }
        }
        if (addedFinal.trim()) {
          setFinalTranscript((prev) => `${prev} ${addedFinal}`.replace(/\s+/g, " ").trim());
        }
        setInterimTranscript(currentInterim.trim());
      };

      recog.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setLiveSttNote("Browser live speech recognition blocked; AI transcription will run on Stop.");
          shouldListenRef.current = false;
        }
      };

      recog.onend = () => {
        if (shouldListenRef.current) {
          try {
            recog.start();
          } catch {
            // Ignore restart collision
          }
        }
      };

      shouldListenRef.current = true;
      recognitionRef.current = recog;
      recog.start();
    } catch {
      setLiveSttSupported(false);
    }
  }

  function stopSpeechRecognition() {
    shouldListenRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error
    }
    recognitionRef.current = null;
    setInterimTranscript("");
  }

  useEffect(() => {
    return () => stopSpeechRecognition();
  }, []);

  // Auto-transcribe via backend AI when recording stops if browser live STT produced empty text
  useEffect(() => {
    if (
      !recorder.isRecording &&
      recorder.audioBlob &&
      recorder.audioBlob !== autoTranscribedBlobRef.current &&
      !combinedTranscript
    ) {
      autoTranscribedBlobRef.current = recorder.audioBlob;
      void handleBackendTranscribe(recorder.audioBlob);
    }
  }, [recorder.isRecording, recorder.audioBlob, combinedTranscript]);

  async function handleStart() {
    setError(null);
    setAnalysis(null);
    setFinalTranscript("");
    setInterimTranscript("");
    autoTranscribedBlobRef.current = null;
    await recorder.startRecording();
    startSpeechRecognition();
  }

  function handlePause() {
    recorder.pauseRecording();
    stopSpeechRecognition();
  }

  function handleResume() {
    recorder.resumeRecording();
    startSpeechRecognition();
  }

  function handleStop() {
    stopSpeechRecognition();
    recorder.stopRecording();
  }

  function handleReset() {
    stopSpeechRecognition();
    recorder.resetRecording();
    setFinalTranscript("");
    setInterimTranscript("");
    setAnalysis(null);
    setError(null);
    autoTranscribedBlobRef.current = null;
  }

  async function handleBackendTranscribe(blobOverride?: Blob) {
    const blob = blobOverride || recorder.audioBlob;
    if (!blob) return;
    setTranscribing(true);
    setError(null);
    try {
      const res = await transcribeAudioBlob(blob, recorder.durationSeconds);
      if (res.configured && res.transcript) {
        setFinalTranscript(res.transcript);
        setInterimTranscript("");
      } else if (res.setup_message) {
        setError(res.setup_message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio transcription failed.");
    } finally {
      setTranscribing(false);
    }
  }

  async function handleAnalyzeAndSave() {
    if (!user) return;
    if (!combinedTranscript && !recorder.audioBlob) {
      setError("Please record your voice or enter transcript text first.");
      return;
    }

    setAnalyzing(true);
    setError(null);

    let audioStoragePath: string | null = null;
    let audioUrl: string | null = null;

    if (recorder.audioBlob) {
      try {
        const uploaded = await uploadLiveRecordingAudio(user.uid, recorder.audioBlob);
        audioStoragePath = uploaded.storagePath;
        audioUrl = uploaded.downloadUrl;
      } catch {
        // Continue saving transcript and AI report to Firestore when Cloud Storage is unavailable.
      }
    }

    try {
      const res = await analyzeLiveRecordingSession({
        topicCategory: category,
        topic,
        transcript: combinedTranscript,
        durationSeconds: recorder.durationSeconds || 5,
        audioBlob: recorder.audioBlob,
        audioStoragePath,
        audioUrl,
      });
      setAnalysis(res);
      if (res.transcript && !finalTranscript) {
        setFinalTranscript(res.transcript);
      }
      if (res.before_after) {
        setBeforeAfter(res.before_after);
      }
      await refreshHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze live recording.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleDeleteHistory(sessionId: string, storagePath?: unknown) {
    if (!window.confirm("Delete this saved live recording and report?")) return;
    try {
      if (typeof storagePath === "string" && storagePath) {
        await deleteStorageFile(storagePath);
      }
      await deleteLiveRecordingSession(sessionId);
      await refreshHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete recording.");
    }
  }

  // Highlight filler words and mistake spans inline in transcript view
  const highlightedTranscript = useMemo(() => {
    const text = analysis?.transcript || combinedTranscript;
    if (!text) return null;
    const fillerSet = new Set(
      (analysis?.speaking_metrics.filler_words_found || []).map((w) => w.toLowerCase())
    );
    const mistakePhrases = (analysis?.grammar_errors || [])
      .map((e) => e.original.trim())
      .filter((p) => p.length > 1);

    let fragments: Array<{ text: string; kind: "normal" | "mistake" | "filler" }> = [
      { text, kind: "normal" },
    ];

    for (const phrase of mistakePhrases) {
      const next: typeof fragments = [];
      const lowerPhrase = phrase.toLowerCase();
      for (const frag of fragments) {
        if (frag.kind !== "normal") {
          next.push(frag);
          continue;
        }
        const idx = frag.text.toLowerCase().indexOf(lowerPhrase);
        if (idx === -1) {
          next.push(frag);
        } else {
          if (idx > 0) next.push({ text: frag.text.slice(0, idx), kind: "normal" });
          next.push({
            text: frag.text.slice(idx, idx + phrase.length),
            kind: "mistake",
          });
          if (idx + phrase.length < frag.text.length) {
            next.push({ text: frag.text.slice(idx + phrase.length), kind: "normal" });
          }
        }
      }
      fragments = next;
    }

    return fragments.map((frag, idx) => {
      if (frag.kind === "mistake") {
        return (
          <mark
            key={`m-${idx}`}
            className="rounded bg-rose-100 px-1 py-0.5 text-rose-900 underline decoration-rose-400"
            title="Grammar/phrasing mistake"
          >
            {frag.text}
          </mark>
        );
      }
      const tokens = frag.text.split(/(\b[\w']+\b)/g);
      return (
        <Fragment key={`f-${idx}`}>
          {tokens.map((tok, tIdx) =>
            fillerSet.has(tok.toLowerCase()) ? (
              <mark
                key={`tok-${idx}-${tIdx}`}
                className="rounded bg-amber-100 px-1 py-0.5 text-amber-900 font-medium"
                title="Filler word"
              >
                {tok}
              </mark>
            ) : (
              <Fragment key={`tok-${idx}-${tIdx}`}>{tok}</Fragment>
            )
          )}
        </Fragment>
      );
    });
  }, [analysis, combinedTranscript]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-brand-primary to-brand-secondary p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
              Real-Time Voice Studio &amp; AI Speech Coach
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Live Voice Recording &amp; AI Analysis
            </h1>
            <p className="mt-1 text-sm text-sky-100 max-w-2xl">
              Record with Pause/Resume controls, view live audio waveform and real-time transcript,
              replay recordings, and track Before vs After growth.
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-4 py-2.5 text-right border border-white/15">
            <p className="text-[11px] uppercase tracking-wider text-sky-200">Timer</p>
            <p className="font-mono text-2xl font-bold">{formatTimer(recorder.durationSeconds)}</p>
          </div>
        </div>
      </div>

      {/* Topic-Based Practice Selector */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">1. Choose Practice Topic</h2>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_LABELS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                disabled={recorder.isRecording}
                onClick={() => {
                  setCategory(cat.id);
                  setTopic(topicsMap[cat.id]?.[0] || DEFAULT_TOPICS[cat.id][0]);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  category === cat.id
                    ? "bg-brand-primary text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Curated {CATEGORY_LABELS.find((c) => c.id === category)?.label} Prompts
            </label>
            <select
              disabled={recorder.isRecording}
              value={topicsMap[category]?.includes(topic) ? topic : ""}
              onChange={(e) => {
                if (e.target.value) setTopic(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {(topicsMap[category] || DEFAULT_TOPICS[category]).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Selected / Custom Topic Prompt
            </label>
            <input
              type="text"
              disabled={recorder.isRecording}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter any custom topic to speak on..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Live Recorder + Waveform + Real-Time Transcript */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AudioWaveform className="h-5 w-5 text-brand-secondary" />
            <h2 className="text-base font-semibold text-slate-900">
              2. Live Recorder &amp; Audio Waveform
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              recorder.isRecording && !recorder.isPaused
                ? "bg-rose-50 text-rose-700 border border-rose-200"
                : recorder.isPaused
                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                  : recorder.audioUrl
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-slate-100 text-slate-600"
            }`}
          >
            {recorder.isRecording && !recorder.isPaused
              ? "Recording Live"
              : recorder.isPaused
                ? "Paused"
                : recorder.audioUrl
                  ? "Recording Ready"
                  : "Ready"}
          </span>
        </div>

        {/* Live Waveform Visualizer */}
        <div className="rounded-2xl bg-slate-900 px-4 py-6 flex items-center justify-center gap-1.5 h-28">
          {recorder.waveformLevels.map((lvl, idx) => (
            <div
              key={idx}
              style={{ height: `${Math.round(lvl * 100)}%` }}
              className={`w-2 rounded-full transition-all duration-75 ${
                recorder.isRecording && !recorder.isPaused
                  ? "bg-gradient-to-t from-brand-accent to-violet-400"
                  : recorder.isPaused
                    ? "bg-amber-400/70"
                    : "bg-slate-600"
              }`}
            />
          ))}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {!recorder.isRecording ? (
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light transition-colors"
            >
              <Mic className="h-4 w-4" />
              Start Recording
            </button>
          ) : (
            <>
              {!recorder.isPaused ? (
                <button
                  type="button"
                  onClick={handlePause}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 transition-colors"
                >
                  <Pause className="h-4 w-4" />
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleResume}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Play className="h-4 w-4" />
                  Resume
                </button>
              )}
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 transition-colors"
              >
                <Square className="h-4 w-4" />
                Stop Recording
              </button>
            </>
          )}

          {(recorder.audioUrl || combinedTranscript) && !recorder.isRecording && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          )}

          {recorder.audioBlob && !recorder.isRecording && (
            <button
              type="button"
              disabled={transcribing}
              onClick={() => handleBackendTranscribe()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-secondary/30 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-brand-secondary hover:bg-indigo-100 disabled:opacity-60"
            >
              {transcribing && <Loader2 className="h-4 w-4 animate-spin" />}
              {transcribing ? "Transcribing Audio..." : "Re-Transcribe Audio (AI)"}
            </button>
          )}
        </div>

        {(recorder.error || error) && (
          <StatusBanner variant="error" message={(recorder.error || error)!} />
        )}
        {liveSttNote && !liveSttSupported && <StatusBanner variant="info" message={liveSttNote} />}

        {/* Audio Replay */}
        {recorder.audioUrl && (
          <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Volume2 className="h-4 w-4 text-brand-primary" />
              Listen / Replay Your Recording ({formatTimer(recorder.durationSeconds)})
            </div>
            <audio controls src={recorder.audioUrl} className="h-9 max-w-full" />
          </div>
        )}

        {/* Real-time Transcript */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Real-Time Speech Transcript
            </label>
            {recorder.isRecording && !recorder.isPaused && (
              <span className="text-[11px] font-medium text-brand-secondary">
                {interimTranscript ? "Hearing speech live..." : "Listening to microphone..."}
              </span>
            )}
          </div>
          <textarea
            rows={4}
            value={
              recorder.isRecording
                ? combinedTranscript
                : finalTranscript
            }
            onChange={(e) => setFinalTranscript(e.target.value)}
            readOnly={recorder.isRecording}
            placeholder="Your spoken words appear here in real time while recording (or after stopping via Gemini AI)..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
          />
        </div>

        <button
          type="button"
          disabled={analyzing || recorder.isRecording || (!combinedTranscript && !recorder.audioBlob)}
          onClick={handleAnalyzeAndSave}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-secondary px-6 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50 transition-colors"
        >
          {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {analyzing
            ? "Analyzing Speech & Saving Report..."
            : "Analyze Speech & Save Performance Report"}
        </button>
      </div>

      {/* AI Communication Performance Report */}
      {analysis && (
        <div className="space-y-5">
          {analysis.scores && (
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <ScoreCard label="Overall" score={analysis.scores.overall} accent="navy" />
              <ScoreCard label="Grammar" score={analysis.scores.grammar} accent="purple" />
              <ScoreCard label="Fluency" score={analysis.scores.fluency} accent="sky" />
              <ScoreCard label="Vocabulary" score={analysis.scores.vocabulary} accent="emerald" />
              <ScoreCard label="Clarity" score={analysis.scores.clarity} accent="purple" />
              <ScoreCard
                label="Pronunciation"
                score={analysis.pronunciation.accuracy_score ?? null}
                accent="sky"
              />
            </div>
          )}

          {/* Speaking Speed & Filler Stats */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Speaking Speed</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {analysis.speaking_metrics.words_per_minute} WPM
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {analysis.speaking_metrics.word_count} words in{" "}
                {analysis.speaking_metrics.duration_seconds}s
              </p>
            </div>
            <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Filler Words Detected</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">
                {analysis.speaking_metrics.filler_word_count}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {analysis.speaking_metrics.filler_words_found.join(", ") || "Clean — zero fillers"}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Pacing &amp; Conciseness</p>
              <p className="mt-1 text-2xl font-bold text-brand-primary">
                {Math.round(analysis.speech_analytics.conciseness_score)}%
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {analysis.speaking_metrics.pacing_feedback}
              </p>
            </div>
          </div>

          {/* Highlighted Transcript & Grammar Mistakes */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-brand-secondary" />
                  Transcript with Highlighted Issues
                </h3>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-900">Mistake</span>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">Filler</span>
                </div>
              </div>
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-800 leading-relaxed">
                {highlightedTranscript}
              </p>

              {analysis.corrected_text && (
                <div>
                  <p className="text-xs font-semibold text-emerald-700 mb-1">
                    AI Corrected &amp; Polished Version
                  </p>
                  <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-950 leading-relaxed">
                    {analysis.corrected_text}
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpenCheck className="h-4 w-4 text-brand-primary" />
                Identified Mistakes &amp; Corrections ({analysis.grammar_errors.length})
              </h3>
              {analysis.grammar_errors.length === 0 ? (
                <p className="text-sm text-slate-600">
                  No major grammatical mistakes identified in this recording.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {analysis.grammar_errors.map((err, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 p-3 text-xs space-y-1"
                    >
                      <p className="text-rose-700 line-through">{err.original}</p>
                      <p className="text-emerald-700 font-semibold">{err.correction}</p>
                      <p className="text-slate-600">{err.explanation}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Performance Summary, Pronunciation & Recommendations */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Award className="h-4 w-4 text-brand-secondary" />
                Performance Report &amp; Suggestions
              </h3>
              {analysis.performance_summary && (
                <p className="text-sm text-slate-700 leading-relaxed">
                  {analysis.performance_summary}
                </p>
              )}
              {analysis.strengths.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-emerald-700 uppercase">Strengths</p>
                  <ul className="mt-1 space-y-1 text-xs text-slate-700">
                    {analysis.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {analysis.recommendations.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-brand-primary uppercase">
                    Improvement Suggestions
                  </p>
                  <ul className="mt-1 list-disc list-inside space-y-1 text-xs text-slate-700">
                    {analysis.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-500" />
                Vocabulary Upgrades &amp; Pronunciation Coach
              </h3>
              {analysis.vocabulary_suggestions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-600 uppercase">
                    Vocabulary Suggestions
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {analysis.vocabulary_suggestions.map((v, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-brand-secondary border border-indigo-200"
                      >
                        {v}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {analysis.pronunciation_tips.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-600 uppercase">
                    Articulation &amp; Pronunciation Guidance
                  </p>
                  <ul className="mt-1 list-disc list-inside space-y-1 text-xs text-slate-700">
                    {analysis.pronunciation_tips.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Before vs After Comparison */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <GitCompareArrows className="h-5 w-5 text-brand-secondary" />
            Before vs After Progress Comparison
          </h2>
          {beforeAfter?.summary && (
            <span className="text-xs font-semibold text-brand-primary">{beforeAfter.summary}</span>
          )}
        </div>

        {!beforeAfter?.has_enough_sessions ? (
          <p className="text-sm text-slate-600">
            {beforeAfter?.summary ||
              "Analyze at least 2 live voice recordings to track Before vs After improvement across fluency, grammar, vocabulary, WPM, and filler words."}
          </p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-6 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={beforeAfter.metric_deltas.slice(0, 5)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="previous_value" name="Previous" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="current_value" name="Latest" fill="#6D28D9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="lg:col-span-6 grid gap-2.5 sm:grid-cols-2">
              {beforeAfter.metric_deltas.map((d) => (
                <div
                  key={d.metric}
                  className="rounded-xl border border-slate-200 p-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-800">{d.metric}</p>
                    <p className="text-[11px] text-slate-500">
                      {d.previous_value} &rarr; {d.current_value}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      d.improved
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {d.delta > 0 ? `+${d.delta}` : d.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Saved Recording History */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-brand-primary" />
            Saved Live Recording History ({history.length})
          </h2>
        </div>

        {loadingHistory ? (
          <p className="text-sm text-slate-500">Loading saved recordings...</p>
        ) : history.length === 0 ? (
          <p className="text-sm text-slate-500">
            No live recordings saved yet. Record and analyze your first speaking clip above.
          </p>
        ) : (
          <div className="space-y-3">
            {history.map((item) => {
              const sid = String(item.sessionId || "");
              const scores = (item.scores as Record<string, number> | undefined) || {};
              const metrics = (item.metrics as Record<string, number> | undefined) || {};
              const audioDownloadUrl = typeof item.audioUrl === "string" ? item.audioUrl : null;
              return (
                <div
                  key={sid}
                  className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-slate-50/50"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-secondary">
                        {String(item.topicCategory || "general")}
                      </span>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {String(item.title || item.question || "Live Recording")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {scores.overall !== undefined && (
                        <span className="rounded-lg bg-brand-primary px-2.5 py-1 text-xs font-bold text-white">
                          {Math.round(scores.overall)}% Overall
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteHistory(sid, item.audioStoragePath)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Delete recording"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 line-clamp-2">
                    {String(item.transcribedText || "")}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      WPM: {metrics.words_per_minute ?? 0} &bull; Fillers:{" "}
                      {metrics.filler_word_count ?? 0}
                    </span>
                    {audioDownloadUrl && (
                      <audio controls src={audioDownloadUrl} className="h-8 max-w-xs" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
