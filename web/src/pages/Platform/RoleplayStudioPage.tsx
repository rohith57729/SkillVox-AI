import { useEffect, useState } from "react";
import { Loader2, Mic, Plus, Send, Square, UserPlus } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  createCustomPersona,
  evaluateRoleplay,
  fetchPersonas,
  sendRoleplayTurn,
  type PersonaItem,
} from "../../services/platformApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";

const SCENARIOS = [
  "Job interview for a Software Engineer role",
  "Self-introduction at a career fair",
  "Classroom project presentation Q&A",
  "Salary negotiation with HR",
  "Handling a frustrated customer complaint",
  "Business client project scope meeting",
  "Workplace status update with manager",
  "Asking clarifying questions confidently",
  "Handling difficult interview pushback",
  "Open-ended everyday fluency chat",
];

interface RoleplayStudioPageProps {
  initialMode?: "roleplay" | "open_conversation" | "challenging" | "interview_roleplay";
}

export function RoleplayStudioPage({ initialMode = "roleplay" }: RoleplayStudioPageProps) {
  const recorder = useAudioRecorder();

  const [mode, setMode] = useState(initialMode);
  const [scenario, setScenario] = useState(SCENARIOS[0]);
  const [companyContext, setCompanyContext] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("English");

  const [personas, setPersonas] = useState<PersonaItem[]>([]);
  const [selectedPersona, setSelectedPersona] = useState<PersonaItem>({
    name: "Priya Sharma",
    role: "HR Interviewer",
    personality: "Warm, structured, attentive",
    communication_style: "supportive yet probing",
    difficulty: "intermediate",
    speaking_behavior: "asks behavioral follow-ups",
  });

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customRole, setCustomRole] = useState("");
  const [customPersonality, setCustomPersonality] = useState("");

  const [history, setHistory] = useState<Array<{ speaker: string; message: string; tip?: string | null }>>([]);
  const [userInput, setUserInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [evaluation, setEvaluation] = useState<Awaited<ReturnType<typeof evaluateRoleplay>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    if (initialMode === "challenging") setScenario("Salary negotiation with HR");
    if (initialMode === "open_conversation") setScenario("Open-ended everyday fluency chat");
  }, [initialMode]);

  useEffect(() => {
    fetchPersonas()
      .then((res) => {
        const all = [...res.builtin, ...res.custom];
        setPersonas(all);
        if (all.length > 0) setSelectedPersona(all[0]);
      })
      .catch(() => {});
  }, []);

  async function handleSavePersona() {
    if (!customName.trim() || !customRole.trim()) return;
    try {
      const created = await createCustomPersona({
        name: customName.trim(),
        role: customRole.trim(),
        personality: customPersonality.trim() || "Realistic and engaging",
        communication_style: "adaptive",
        difficulty: "intermediate",
        speaking_behavior: "asks dynamic follow-up questions",
      });
      setPersonas((prev) => [...prev, created]);
      setSelectedPersona(created);
      setShowCustomForm(false);
      setCustomName("");
      setCustomRole("");
      setCustomPersonality("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save custom persona.");
    }
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const stt = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (stt.configured && stt.transcript) setUserInput(stt.transcript);
      else setError(stt.setup_message || "Speech-to-text not configured.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSend() {
    if (!userInput.trim()) return;
    const msg = userInput.trim();
    const nextHist = [...history, { speaker: "You", message: msg }];
    setHistory(nextHist);
    setUserInput("");
    setError(null);
    setBusy(true);
    try {
      const res = await sendRoleplayTurn({
        scenario,
        mode,
        target_language: targetLanguage,
        company_or_context: companyContext || undefined,
        persona: selectedPersona,
        history: nextHist.map((h) => ({ speaker: h.speaker, message: h.message })),
        user_message: msg,
      });
      if (!res.ai_configured && res.setup_message) {
        setError(res.setup_message);
      } else {
        const combined = [res.ai_reply, res.follow_up_question].filter(Boolean).join(" ");
        setHistory((prev) => [
          ...prev,
          { speaker: selectedPersona.name, message: combined, tip: res.inline_grammar_tip },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Roleplay turn failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluate() {
    if (history.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await evaluateRoleplay({
        scenario,
        mode,
        persona_name: selectedPersona.name,
        history: history.map((h) => ({ speaker: h.speaker, message: h.message })),
      });
      setEvaluation(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            AI Roleplay &amp; Conversation Simulator
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Practice real-life conversations, challenging objections, and open-ended fluency with
            customizable AI personas and dynamic follow-up questions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <UserPlus className="h-4 w-4" />
          Custom Persona
        </button>
      </div>

      {showCustomForm && (
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 grid gap-3 sm:grid-cols-4">
          <input
            placeholder="Persona Name (e.g. Alex)"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Role (e.g. Tech Recruiter)"
            value={customRole}
            onChange={(e) => setCustomRole(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Personality (e.g. Direct & fast)"
            value={customPersonality}
            onChange={(e) => setCustomPersonality(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={handleSavePersona}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-secondary px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Save Persona
          </button>
        </div>
      )}

      {/* Config Row */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 grid gap-4 md:grid-cols-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Mode</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="roleplay">Interactive Roleplay</option>
            <option value="open_conversation">Open-Ended Conversation</option>
            <option value="challenging">Challenging Conversation</option>
            <option value="interview_roleplay">AI Interview Roleplay</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Scenario</label>
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {SCENARIOS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">AI Persona</label>
          <select
            value={selectedPersona.name}
            onChange={(e) => {
              const found = personas.find((p) => p.name === e.target.value);
              if (found) setSelectedPersona(found);
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {personas.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name} ({p.role})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
            Language / Context
          </label>
          <div className="flex gap-2">
            <input
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value)}
              placeholder="English"
              className="w-1/2 rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              value={companyContext}
              onChange={(e) => setCompanyContext(e.target.value)}
              placeholder="Company"
              className="w-1/2 rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {/* Conversation Box */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-500">
            Partner: <span className="text-brand-primary">{selectedPersona.name}</span> &bull;{" "}
            {selectedPersona.personality}
          </p>
          <button
            type="button"
            onClick={handleEvaluate}
            disabled={busy || history.length === 0}
            className="rounded-xl bg-brand-secondary px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            End &amp; Evaluate Session
          </button>
        </div>

        <div className="min-h-[220px] max-h-96 overflow-y-auto space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
          {history.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-12">
              Say hello or introduce your topic below to start the conversation with{" "}
              {selectedPersona.name}.
            </p>
          ) : (
            history.map((h, i) => (
              <div
                key={i}
                className={`rounded-xl p-3 text-sm ${
                  h.speaker === "You"
                    ? "bg-brand-primary text-white ml-10"
                    : "bg-white border border-slate-200 text-slate-900 mr-10"
                }`}
              >
                <p className="text-[11px] font-bold uppercase opacity-75">{h.speaker}</p>
                <p className="mt-1">{h.message}</p>
                {h.tip && (
                  <p className="mt-1.5 text-xs text-brand-secondary bg-indigo-50 px-2 py-1 rounded">
                    Coach tip: {h.tip}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          {!recorder.isRecording ? (
            <button
              type="button"
              onClick={recorder.startRecording}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <Mic className="h-4 w-4" />
              Voice
            </button>
          ) : (
            <button
              type="button"
              onClick={recorder.stopRecording}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white"
            >
              <Square className="h-4 w-4" />
              Stop ({recorder.durationSeconds.toFixed(1)}s)
            </button>
          )}
          {recorder.audioBlob && !recorder.isRecording && (
            <button
              type="button"
              onClick={handleTranscribe}
              className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-brand-secondary"
            >
              Transcribe
            </button>
          )}
          <input
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSend();
            }}
            placeholder="Type or voice-transcribe your response..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={busy || !userInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send
          </button>
        </div>
      </div>

      {evaluation && evaluation.scores && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-5">
            <ScoreCard label="Overall" score={evaluation.scores.overall} accent="navy" />
            <ScoreCard label="Clarity" score={evaluation.scores.clarity} accent="sky" />
            <ScoreCard label="Professionalism" score={evaluation.scores.professionalism} accent="purple" />
            <ScoreCard label="Adaptability" score={evaluation.scores.adaptability} accent="emerald" />
            <ScoreCard label="Relevance" score={evaluation.scores.relevance} accent="navy" />
          </div>
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 space-y-2 text-sm">
            <p className="font-semibold text-slate-900">Session Feedback</p>
            <p className="text-slate-700">{evaluation.summary}</p>
            {evaluation.pressure_handling_notes && (
              <p className="text-slate-600">
                <strong>Composure under pressure:</strong> {evaluation.pressure_handling_notes}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
