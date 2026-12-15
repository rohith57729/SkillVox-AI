import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { StatusBanner } from "../../components/common/StatusBanner";

export function SettingsPage() {
  const { user, resetPassword, logout } = useAuth();
  const [msg, setMsg] = useState<string | null>(null);

  async function handleReset() {
    if (!user?.email) {
      setMsg("Password reset is only available for Email & Password accounts.");
      return;
    }
    await resetPassword(user.email);
    setMsg(`Password reset email sent to ${user.email}.`);
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings &amp; Privacy</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage security preferences and microphone/camera privacy.
        </p>
      </div>

      {msg && <StatusBanner variant="success" message={msg} />}

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-3 text-sm">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <ShieldCheck className="h-5 w-5 text-brand-secondary" />
          Privacy &amp; Data Protection
        </div>
        <ul className="list-disc pl-5 text-slate-600 space-y-1">
          <li>Microphone and camera access are requested only when you explicitly start recording or camera self-check.</li>
          <li>Camera video preview stays local in your browser and never claims to read internal emotions.</li>
          <li>Your transcripts, resumes, and recordings are restricted to your Firebase UID and can be deleted anytime in the Recording Library.</li>
        </ul>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleReset}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800"
        >
          Send Password Reset Email
        </button>
        <button
          type="button"
          onClick={() => logout()}
          className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
