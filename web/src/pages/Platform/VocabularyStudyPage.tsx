import { useEffect, useState } from "react";
import { BookMarked, Loader2, Plus, Sparkles, Trash2, Volume2 } from "lucide-react";
import {
  createStudySet,
  deleteStudySet,
  fetchDailyVocabulary,
  fetchStudySets,
} from "../../services/platformApiService";
import { StatusBanner } from "../../components/common/StatusBanner";

interface VocabularyStudyPageProps {
  initialTab?: "vocabulary" | "study-sets";
}

export function VocabularyStudyPage({ initialTab = "vocabulary" }: VocabularyStudyPageProps) {
  const [tab, setTab] = useState(initialTab);
  const [topic, setTopic] = useState("software engineering & interviews");
  const [level, setLevel] = useState("intermediate");
  const [words, setWords] = useState<
    Array<{
      word: string;
      part_of_speech: string;
      meaning: string;
      synonyms: string[];
      workplace_example: string;
    }>
  >([]);

  const [studySets, setStudySets] = useState<Array<Record<string, unknown>>>([]);
  const [setTitle, setSetTitle] = useState("");
  const [newTerm, setNewTerm] = useState("");
  const [newMeaning, setNewMeaning] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  function loadSets() {
    fetchStudySets()
      .then((res) => setStudySets(res.study_sets))
      .catch(() => {});
  }

  useEffect(() => {
    loadSets();
  }, []);

  async function handleGenerateVocab() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetchDailyVocabulary(topic, level);
      if (!res.ai_configured && res.setup_message) setError(res.setup_message);
      setWords(res.daily_words);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load vocabulary.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveWordToSet(w: { word: string; meaning: string; workplace_example: string }) {
    try {
      await createStudySet({
        title: `Saved: ${w.word}`,
        language: "English",
        items: [{ term: w.word, meaning: w.meaning, example: w.workplace_example }],
      });
      setMsg(`Saved "${w.word}" to Personalized Study Sets.`);
      loadSets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save word.");
    }
  }

  async function handleCreateCustomSet() {
    if (!setTitle.trim() || !newTerm.trim()) {
      setError("Enter a study set title and at least one word/phrase.");
      return;
    }
    setError(null);
    try {
      await createStudySet({
        title: setTitle.trim(),
        language: "English",
        items: [{ term: newTerm.trim(), meaning: newMeaning.trim(), example: "" }],
      });
      setSetTitle("");
      setNewTerm("");
      setNewMeaning("");
      setMsg("Study set created.");
      loadSets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create study set.");
    }
  }

  async function handleDeleteSet(setId: string) {
    try {
      await deleteStudySet(setId);
      loadSets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  function speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          AI Vocabulary Coach &amp; Personalized Study Sets
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Learn workplace vocabulary with synonyms and examples, and build your own saved word
          lists with audio pronunciation.
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("vocabulary")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === "vocabulary" ? "bg-brand-primary text-white" : "bg-white border border-slate-200"
          }`}
        >
          AI Vocabulary Coach
        </button>
        <button
          type="button"
          onClick={() => setTab("study-sets")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === "study-sets" ? "bg-brand-primary text-white" : "bg-white border border-slate-200"
          }`}
        >
          Personalized Study Sets ({studySets.length})
        </button>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {msg && <StatusBanner variant="success" message={msg} />}

      {tab === "vocabulary" ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 flex flex-wrap gap-3 items-center">
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic (e.g. product management, leadership)"
              className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <button
              type="button"
              onClick={handleGenerateVocab}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate Daily Vocabulary
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {words.map((w, i) => (
              <div key={i} className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-brand-primary">{w.word}</h3>
                    <span className="text-xs text-brand-secondary font-medium">
                      {w.part_of_speech}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => speak(w.word)}
                      className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50"
                      title="Hear pronunciation"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveWordToSet(w)}
                      className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-brand-secondary"
                    >
                      Save
                    </button>
                  </div>
                </div>
                <p className="text-sm text-slate-700">{w.meaning}</p>
                <p className="text-xs text-slate-500">Synonyms: {w.synonyms.join(", ")}</p>
                <p className="text-xs bg-slate-50 p-2.5 rounded-lg text-slate-700">
                  &ldquo;{w.workplace_example}&rdquo;
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 grid gap-3 sm:grid-cols-4">
            <input
              placeholder="Study Set Name"
              value={setTitle}
              onChange={(e) => setSetTitle(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Word or Phrase"
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Meaning / Usage"
              value={newMeaning}
              onChange={(e) => setNewMeaning(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={handleCreateCustomSet}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Create Set
            </button>
          </div>

          {studySets.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center border border-slate-200 text-sm text-slate-500">
              <BookMarked className="mx-auto h-8 w-8 text-slate-400 mb-2" />
              No study sets saved yet. Save words from the Vocabulary Coach or create your own above.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {studySets.map((s) => {
                const items = (s.items as Array<Record<string, string>>) || [];
                const sid = String(s.setId || "");
                return (
                  <div key={sid} className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900">{String(s.title || "Study Set")}</h3>
                      <button
                        type="button"
                        onClick={() => handleDeleteSet(sid)}
                        className="text-rose-600 hover:text-rose-700 p-1"
                        title="Delete set"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between text-sm bg-slate-50 p-2.5 rounded-lg">
                        <div>
                          <span className="font-semibold text-brand-primary">{it.term}</span>
                          {it.meaning && <span className="text-slate-600"> — {it.meaning}</span>}
                        </div>
                        <button type="button" onClick={() => speak(it.term)}>
                          <Volume2 className="h-4 w-4 text-slate-600" />
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
