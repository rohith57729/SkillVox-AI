import { useEffect, useState } from "react";
import { Loader2, Mic, Send, Square, Users } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  evaluateGroupDiscussion,
  fetchGDHistory,
  fetchGDTopics,
  respondInGroupDiscussion,
  startGroupDiscussion,
} from "../../services/advancedApiService";
import { StatusBanner } from "../../components/common/StatusBanner";
import { ScoreCard } from "../../components/common/ScoreCard";
import type { GDEvaluateResult, GDParticipant, GDTurn } from "../../types/advancedModels";

export function GroupDiscussionPage() {
  const recorder = useAudioRecorder();

  const [topics, setTopics] = useState<string[]>([
    "Should AI tools be allowed in university exams and technical interviews?",
  ]);
  const [selectedTopic, setSelectedTopic] = useState(topics[0]);
  const [userStance, setUserStance] = useState("balanced");
  const [participants, setParticipants] = useState<GDParticipant[]>([]);
  const [turns, setTurns] = useState<GDTurn[]>([]);
  const [messageInput, setMessageInput] = useState("");
  const [started, setStarted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [report, setReport] = useState<GDEvaluateResult | null>(null);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchGDTopics()
      .then((list) => {
        if (list.length > 0) {
          setTopics(list);
          setSelectedTopic(list[0]);
        }
      })
      .catch(() => {});
    fetchGDHistory().then(setHistory).catch(() => {});
  }, []);

  async function handleStart() {
    setError(null);
    setReport(null);
    setLoading(true);
    try {
      const res = await startGroupDiscussion(selectedTopic, userStance);
      if (!res.ai_configured && res.setup_message) {
        setError(res.setup_message);
        return;
      }
      setParticipants(res.participants);
      setTurns(res.turns);
      setStarted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start group discussion.");
    } finally {
      setLoading(false);
    }
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setError(null);
    setLoading(true);
    try {
      const res = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (!res.configured) {
        setError(res.setup_message || "Speech-to-text is not configured.");
      } else if (res.transcript) {
        setMessageInput(res.transcript);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSendTurn() {
    if (!messageInput.trim() || !started) return;
    const userTurn: GDTurn = {
      speaker: "You",
      role: "Candidate",
      is_user: true,
      message: messageInput.trim(),
    };
    const updatedHistory = [...turns, userTurn];
    setTurns(updatedHistory);
    setMessageInput("");
    setError(null);
    setLoading(true);

    try {
      const res = await respondInGroupDiscussion({
        topic: selectedTopic,
        participants,
        history: updatedHistory,
        user_message: userTurn.message,
      });
      if (!res.ai_configured && res.setup_message) {
        setError(res.setup_message);
      } else {
        setTurns((prev) => [...prev, ...res.new_turns]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get AI responses.");
    } finally {
      setLoading(false);
    }
  }

  async function handleEvaluate() {
    setError(null);
    setEvaluating(true);
    try {
      const res = await evaluateGroupDiscussion({
        topic: selectedTopic,
        history: turns,
      });
      setReport(res);
      fetchGDHistory().then(setHistory).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setEvaluating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Group Discussion Simulator</h1>
        <p className="mt-1 text-sm text-slate-600">
          Discuss real topics with 3 distinct AI peers using voice or text and get evaluated on
          turn-taking, listening, clarity, and argument quality.
        </p>
      </div>

      {/* Topic Setup */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label htmlFor="gd-topic" className="block text-sm font-medium text-slate-700 mb-1.5">
              Group Discussion Topic
            </label>
            <select
              id="gd-topic"
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="gd-stance" className="block text-sm font-medium text-slate-700 mb-1.5">
              Your Stance
            </label>
            <select
              id="gd-stance"
              value={userStance}
              onChange={(e) => setUserStance(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="supportive">In Favor</option>
              <option value="critical">Against / Critical</option>
              <option value="balanced">Balanced Moderator</option>
            </select>
          </div>
        </div>
        <button
          type="button"
          onClick={handleStart}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
          {started ? "Restart Discussion" : "Start Group Discussion"}
        </button>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {started && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Participants */}
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">AI Panel Participants</h2>
            {participants.map((p) => (
              <div key={p.name} className="rounded-xl bg-slate-50 p-3 border border-slate-200">
                <p className="text-sm font-bold text-brand-primary">
                  {p.name} &bull; <span className="text-brand-secondary">{p.role}</span>
                </p>
                <p className="mt-1 text-xs text-slate-600">{p.personality}</p>
              </div>
            ))}
            <button
              type="button"
              onClick={handleEvaluate}
              disabled={evaluating}
              className="w-full rounded-xl bg-brand-secondary py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              {evaluating ? "Evaluating..." : "Finish & Evaluate My GD"}
            </button>
          </div>

          {/* Discussion Transcript & Input */}
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 lg:col-span-2 flex flex-col gap-4">
            <div className="max-h-96 overflow-y-auto space-y-3 pr-1">
              {turns.map((turn, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3.5 text-sm ${
                    turn.is_user
                      ? "bg-brand-primary text-white ml-8"
                      : "bg-slate-100 text-slate-900 mr-8"
                  }`}
                >
                  <p className="text-[11px] font-bold uppercase opacity-80">
                    {turn.speaker} ({turn.role})
                  </p>
                  <p className="mt-1 leading-relaxed">{turn.message}</p>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {!recorder.isRecording ? (
                  <button
                    type="button"
                    onClick={recorder.startRecording}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Speak Turn
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={recorder.stopRecording}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Stop ({recorder.durationSeconds.toFixed(1)}s)
                  </button>
                )}
                {recorder.audioBlob && !recorder.isRecording && (
                  <button
                    type="button"
                    onClick={handleTranscribe}
                    className="rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-brand-secondary"
                  >
                    Transcribe Voice
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSendTurn();
                  }}
                  placeholder="Share your point or respond to Aarav/Meera/Kabir..."
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSendTurn}
                  disabled={loading || !messageInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {report && (
        <div className="space-y-4">
          {report.setup_message && <StatusBanner variant="warning" message={report.setup_message} />}
          {report.scores && (
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <ScoreCard label="Overall" score={report.scores.overall} accent="navy" />
              <ScoreCard label="Turn-Taking" score={report.scores.turn_taking} accent="purple" />
              <ScoreCard label="Listening" score={report.scores.listening} accent="sky" />
              <ScoreCard label="Clarity" score={report.scores.clarity} accent="emerald" />
              <ScoreCard label="Arguments" score={report.scores.argument_quality} accent="navy" />
              <ScoreCard label="Politeness" score={report.scores.politeness_and_respect} accent="sky" />
            </div>
          )}
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              Group Discussion Performance Report ({report.user_turn_count} turns,{" "}
              {report.user_word_count} words)
            </h3>
            <p className="text-sm text-slate-700">{report.summary}</p>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Past Group Discussions ({history.length})
          </h3>
          <div className="divide-y divide-slate-100 text-sm">
            {history.map((h, i) => (
              <div key={i} className="py-2.5 flex justify-between gap-4">
                <span className="truncate text-slate-700">{String(h.topic || "GD Session")}</span>
                <span className="font-bold text-brand-primary">
                  {Math.round(Number(((h.scores as Record<string, unknown>) || {}).overall || 0))}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
