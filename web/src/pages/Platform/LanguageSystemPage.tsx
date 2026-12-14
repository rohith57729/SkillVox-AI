import { useEffect, useState } from "react";
import { CheckCircle2, Globe, Loader2, Mic, Send, Square, Volume2 } from "lucide-react";
import { useAudioRecorder } from "../../hooks/useAudioRecorder";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  fetchLanguageCapabilities,
  runBilingualTutor,
  saveLanguagePreferences,
  type LanguageCapabilityItem,
} from "../../services/platformApiService";
import { StatusBanner } from "../../components/common/StatusBanner";

interface LanguageSystemPageProps {
  initialTab?: "preferences" | "tutor";
}

export function LanguageSystemPage({ initialTab = "tutor" }: LanguageSystemPageProps) {
  const recorder = useAudioRecorder();

  const [tab, setTab] = useState(initialTab);
  const [languages, setLanguages] = useState<LanguageCapabilityItem[]>([]);
  const [nativeLang, setNativeLang] = useState("Telugu");
  const [targetLang, setTargetLang] = useState("English");
  const [accent, setAccent] = useState<"en-US" | "en-GB" | "en-AU">("en-US");
  const [mode, setMode] = useState("conversation");
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<Array<{ role: string; content: string }>>([]);
  const [tutorResult, setTutorResult] = useState<Awaited<ReturnType<typeof runBilingualTutor>> | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    fetchLanguageCapabilities()
      .then(setLanguages)
      .catch(() => {});
  }, []);

  async function handleSavePrefs() {
    setError(null);
    setStatus(null);
    setBusy(true);
    try {
      await saveLanguagePreferences({
        native_language: nativeLang,
        target_language: targetLang,
        english_accent: accent,
        explanation_in_native: true,
      });
      setStatus(`Saved language preferences (${nativeLang} -> ${targetLang}, ${accent}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save preferences.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTranscribe() {
    if (!recorder.audioBlob) return;
    setBusy(true);
    try {
      const res = await transcribeAudioBlob(recorder.audioBlob, recorder.durationSeconds);
      if (res.configured && res.transcript) setMessage(res.transcript);
      else setError(res.setup_message || "Speech-to-text unavailable.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAskTutor() {
    if (!message.trim()) return;
    const text = message.trim();
    setMessage("");
    setError(null);
    setBusy(true);
    try {
      const res = await runBilingualTutor({
        native_language: nativeLang,
        target_language: targetLang,
        mode,
        user_message: text,
        history,
      });
      setTutorResult(res);
      if (res.reply_in_target) {
        setHistory((prev) => [
          ...prev,
          { role: "user", content: text },
          { role: "tutor", content: res.reply_in_target || "" },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tutor request failed.");
    } finally {
      setBusy(false);
    }
  }

  function speakTarget(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Multilingual Communication &amp; Language Learning
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Supports 6 Indian languages (English, Telugu, Hindi, Tamil, Kannada, Malayalam) and 6
          international languages (Spanish, French, German, Japanese, Korean, Arabic) with honest
          per-language capability reporting.
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("tutor")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === "tutor" ? "bg-brand-primary text-white" : "bg-white border border-slate-200"
          }`}
        >
          Bilingual AI Tutor
        </button>
        <button
          type="button"
          onClick={() => setTab("preferences")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === "preferences"
              ? "bg-brand-primary text-white"
              : "bg-white border border-slate-200"
          }`}
        >
          Language Preferences &amp; Support Matrix
        </button>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {status && <StatusBanner variant="success" message={status} />}

      {/* Language Selector Bar */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 grid gap-4 md:grid-cols-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
            Native Language
          </label>
          <select
            value={nativeLang}
            onChange={(e) => setNativeLang(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {languages.map((l) => (
              <option key={l.code} value={l.name}>
                {l.name} ({l.native_name})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
            Target Language
          </label>
          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {languages.map((l) => (
              <option key={l.code} value={l.name}>
                {l.name} ({l.native_name})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
            English Accent Model
          </label>
          <select
            value={accent}
            onChange={(e) => setAccent(e.target.value as typeof accent)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="en-US">American (en-US)</option>
            <option value="en-GB">British (en-GB)</option>
            <option value="en-AU">Australian (en-AU)</option>
          </select>
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={handleSavePrefs}
            disabled={busy}
            className="w-full rounded-xl bg-brand-secondary py-2.5 text-sm font-semibold text-white"
          >
            Save Preferences
          </button>
        </div>
      </div>

      {tab === "preferences" ? (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 overflow-x-auto">
          <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Globe className="h-4 w-4 text-brand-secondary" />
            Verified Language Capability Matrix
          </h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 pr-3">Language</th>
                <th className="py-2 pr-3">AI Tutor &amp; Translation</th>
                <th className="py-2 pr-3">Phoneme Engine Support</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {languages.map((l) => (
                <tr key={l.code}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">
                    {l.name} ({l.native_name})
                  </td>
                  <td className="py-2.5 pr-3 text-emerald-700 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Supported
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    {l.azure_phoneme_supported ? (
                      <span className="text-brand-primary font-medium">
                        Azure Supported ({l.phoneme_assessment_ready ? "Ready" : "Needs Azure Key"})
                      </span>
                    ) : (
                      <span className="text-amber-700 font-medium">Not Supported (Text/STT Only)</span>
                    )}
                  </td>
                  <td className="py-2.5 text-slate-600">{l.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
            <div className="flex flex-wrap gap-2 items-center">
              <label className="text-xs font-semibold uppercase text-slate-500">Mode:</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="conversation">Multilingual Speaking / Conversation</option>
                <option value="grammar_explanation">Grammar Explanation in Native Language</option>
                <option value="translation">Professional Translation</option>
                <option value="interview">Multilingual Interview Practice</option>
                <option value="roleplay">Multilingual Roleplay</option>
                <option value="vocabulary">Language-Specific Vocabulary</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              {!recorder.isRecording ? (
                <button
                  type="button"
                  onClick={recorder.startRecording}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <Mic className="h-4 w-4" />
                  Speak Input
                </button>
              ) : (
                <button
                  type="button"
                  onClick={recorder.stopRecording}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white"
                >
                  <Square className="h-4 w-4" />
                  Stop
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
            </div>

            <div className="flex gap-2">
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAskTutor();
                }}
                placeholder={`Ask or practice in ${nativeLang} or ${targetLang}...`}
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={handleAskTutor}
                disabled={busy || !message.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Practice
              </button>
            </div>
          </div>

          {tutorResult && (
            <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3 text-sm">
              {tutorResult.setup_message && (
                <StatusBanner variant="warning" message={tutorResult.setup_message} />
              )}
              {tutorResult.reply_in_target && (
                <div className="rounded-xl bg-indigo-50 p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold uppercase text-brand-secondary">
                      {tutorResult.target_language} Response
                    </span>
                    <button
                      type="button"
                      onClick={() => speakTarget(tutorResult.reply_in_target || "")}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary"
                    >
                      <Volume2 className="h-4 w-4" /> Listen
                    </button>
                  </div>
                  <p className="font-semibold text-slate-900">{tutorResult.reply_in_target}</p>
                </div>
              )}
              {tutorResult.explanation_in_native && (
                <p>
                  <strong>Explanation ({tutorResult.native_language}):</strong>{" "}
                  {tutorResult.explanation_in_native}
                </p>
              )}
              {tutorResult.grammar_notes.length > 0 && (
                <ul className="list-disc pl-5 text-slate-700">
                  {tutorResult.grammar_notes.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
