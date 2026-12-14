import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Clock, Loader2, Mic, Send, Square } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import { evaluatePresentation } from "../../services/platformApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";

interface PresentationCoachPageProps {
  initialType?: "public_speaking" | "pitch";
}

export function PresentationCoachPage({ initialType = "public_speaking" }: PresentationCoachPageProps) {
  const recorder = useAudioRecorder();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);

  const [presType, setPresType] = useState<"public_speaking" | "pitch" | "classroom">(initialType);
  const [title, setTitle] = useState("Final-Year Project Pitch");
  const [targetDuration, setTargetDuration] = useState(120);
  const [prepSeconds, setPrepSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [visualNotes, setVisualNotes] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof evaluatePresentation>> | null>(null);

  useEffect(() => {
    setPresType(initialType);
  }, [initialType]);

  useEffect(() => {
    if (prepSeconds <= 0) return;
    const t = window.setTimeout(() => setPrepSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [prepSeconds]);

  useEffect(() => {
    return () => {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function toggleCamera() {
    if (cameraEnabled) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      setCameraEnabled(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      camStreamRef.current = stream;
      setCameraEnabled(true);
      if (videoRef.current) videoRef.current.srcObject = stream;
      setVisualNotes(
        "Optional camera self-check enabled: maintain upright posture, steady eye-level framing, and natural hand gestures."
      );
    } catch (err) {
      setError(
        err instanceof Error ? `Camera permission denied: ${err.message}` : "Camera unavailable."
      );
    }
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const stt = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (stt.configured && stt.transcript) setTranscript(stt.transcript);
      else setError(stt.setup_message || "Speech-to-text not configured.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluate() {
    if (transcript.trim().length < 5) {
      setError("Record and transcribe (or enter) your speech transcript first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await evaluatePresentation({
        title: title.trim() || "Speech Practice",
        transcript: transcript.trim(),
        duration_seconds: recorder.durationSeconds || 30,
        target_duration_seconds: targetDuration,
        presentation_type: presType,
        visual_notes: cameraEnabled ? visualNotes : undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Presentation evaluation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Public Speaking, Presentation &amp; Pitch Coach
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Practice speeches with prep &amp; target timers, detailed pacing/hedging analytics,
          optional visual framing check, and AI audience Q&amp;A.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Presentation Title"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <select
            value={presType}
            onChange={(e) => setPresType(e.target.value as typeof presType)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
          >
            <option value="public_speaking">Public Speaking</option>
            <option value="pitch">Pitch Presentation</option>
            <option value="classroom">Classroom Seminar</option>
          </select>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">Target (sec):</label>
            <input
              type="number"
              min={15}
              max={900}
              value={targetDuration}
              onChange={(e) => setTargetDuration(Number(e.target.value) || 60)}
              className="w-24 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => setPrepSeconds(30)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <Clock className="h-3.5 w-3.5" />
              {prepSeconds > 0 ? `${prepSeconds}s` : "30s Prep"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          {!recorder.isRecording ? (
            <button
              type="button"
              onClick={recorder.startRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Mic className="h-4 w-4" />
              Start Speech Recording
            </button>
          ) : (
            <button
              type="button"
              onClick={recorder.stopRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Square className="h-4 w-4" />
              Stop ({recorder.durationSeconds.toFixed(1)}s / {targetDuration}s)
            </button>
          )}
          {recorder.audioBlob && !recorder.isRecording && (
            <button
              type="button"
              onClick={handleTranscribe}
              className="rounded-xl bg-brand-secondary px-4 py-2.5 text-sm font-semibold text-white"
            >
              Transcribe Speech
            </button>
          )}
          <button
            type="button"
            onClick={toggleCamera}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-slate-700"
          >
            {cameraEnabled ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
            {cameraEnabled ? "Disable Camera" : "Optional Camera Self-Check"}
          </button>
        </div>

        {cameraEnabled && (
          <div className="rounded-xl bg-slate-900 p-3 text-white space-y-2">
            <video ref={videoRef} autoPlay muted playsInline className="h-48 rounded-lg mx-auto" />
            <p className="text-[11px] text-sky-200 text-center">
              Optional visual framing aid (camera feed stays local in your browser; SkillVox never
              claims to measure internal emotions from facial appearance).
            </p>
          </div>
        )}

        <textarea
          rows={4}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Your speech or pitch transcript..."
          className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
        />

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleEvaluate}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Evaluate Presentation &amp; Generate Audience Q&amp;A
          </button>
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {result && (
        <div className="space-y-4">
          {result.setup_message && <StatusBanner variant="warning" message={result.setup_message} />}
          {result.scores && (
            <div className="grid gap-4 sm:grid-cols-5">
              <ScoreCard label="Overall" score={result.scores.overall} accent="navy" />
              <ScoreCard label="Structure" score={result.scores.structure} accent="purple" />
              <ScoreCard label="Clarity" score={result.scores.clarity} accent="sky" />
              <ScoreCard label="Engagement" score={result.scores.engagement} accent="emerald" />
              <ScoreCard label="Conciseness" score={result.scores.conciseness} accent="navy" />
            </div>
          )}

          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                Pacing &amp; Target Duration ({result.target_duration_met ? "On Target" : `Delta ${result.duration_delta_seconds}s`})
              </h3>
              <p className="text-sm text-slate-700">
                WPM: {result.analytics.words_per_minute} &bull; Fillers:{" "}
                {result.analytics.filler_word_count} &bull; Hedging:{" "}
                {result.analytics.hedging_count}
              </p>
              <ul className="mt-2 list-disc pl-5 text-sm text-slate-600 space-y-1">
                {result.structure_feedback.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                AI Audience Follow-Up Questions
              </h3>
              <ul className="list-decimal pl-5 text-sm text-slate-700 space-y-1.5">
                {result.audience_questions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
