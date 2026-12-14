import { useEffect, useState, type ChangeEvent } from "react";
import { Edit2, FolderOpen, Loader2, Search, Trash2, Upload } from "lucide-react";
import { transcribeAudioBlob } from "../../services/aiApiService";
import {
  deleteRecording,
  fetchRecordings,
  renameRecording,
} from "../../services/platformApiService";
import { StatusBanner } from "../../components/common/StatusBanner";

export function RecordingLibraryPage() {
  const [recordings, setRecordings] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadTranscript, setUploadTranscript] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchRecordings(search, filterType);
      setRecordings(res.recordings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load recording library.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [filterType]);

  async function handleRename(sessionId: string, currentTitle: string) {
    const next = window.prompt("Rename recording:", currentTitle);
    if (!next || !next.trim()) return;
    try {
      await renameRecording(sessionId, next.trim());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rename failed.");
    }
  }

  async function handleDelete(sessionId: string) {
    if (!window.confirm("Delete this recording record permanently?")) return;
    try {
      await deleteRecording(sessionId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function handleAudioUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setUploadTranscript(null);
    try {
      const res = await transcribeAudioBlob(file, 0);
      if (res.configured && res.transcript) {
        setUploadTranscript(res.transcript);
      } else {
        setError(res.setup_message || "Transcription not configured.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload transcription failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recording Library</h1>
          <p className="mt-1 text-sm text-slate-600">
            Search, filter, rename, delete, and review saved transcripts &amp; analytics, or upload
            audio/video files for transcription.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Upload Audio / Video
          <input type="file" accept="audio/*,video/*" onChange={handleAudioUpload} className="hidden" />
        </label>
      </div>

      {uploadTranscript && (
        <StatusBanner variant="success" title="Uploaded Recording Transcript" message={uploadTranscript} />
      )}
      {error && <StatusBanner variant="error" message={error} />}

      <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 flex flex-wrap gap-3">
        <div className="flex flex-1 min-w-[220px] items-center gap-2 rounded-xl border border-slate-300 px-3">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") load();
            }}
            placeholder="Search by title, prompt, or transcript..."
            className="w-full py-2 text-sm focus:outline-none"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Types</option>
          <option value="communication">Speaking &amp; Presentations</option>
          <option value="grammar">Grammar</option>
          <option value="pronunciation">Pronunciation</option>
        </select>
        <button
          type="button"
          onClick={load}
          className="rounded-xl bg-brand-secondary px-4 py-2 text-sm font-semibold text-white"
        >
          Search
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white p-12 text-center border border-slate-200">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-primary" />
        </div>
      ) : recordings.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center border border-slate-200 text-sm text-slate-500">
          <FolderOpen className="mx-auto h-8 w-8 text-slate-400 mb-2" />
          No matching recordings found.
        </div>
      ) : (
        <div className="space-y-3">
          {recordings.map((rec) => {
            const sid = String(rec.sessionId || "");
            const title = String(rec.title || rec.question || "Session");
            const scores = (rec.scores as Record<string, number>) || {};
            return (
              <div
                key={sid}
                className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase text-brand-secondary">
                    {String(rec.type || "session")}
                  </span>
                  <h3 className="font-semibold text-slate-900 truncate">{title}</h3>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                    {String(rec.transcribedText || "")}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-brand-primary text-sm">
                    {Math.round(scores.overall ?? scores.grammar ?? 0)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRename(sid, title)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                    title="Rename"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(sid)}
                    className="rounded-lg border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
