import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Loader2, Sparkles } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { StatusBanner } from "../../components/common/StatusBanner";

export function ForgotPasswordPage() {
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSent(false);

    if (!email.trim()) {
      setError("Please enter your account email address.");
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send password reset email."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border border-slate-200">
        <Link to="/" className="inline-flex items-center gap-2 text-brand-primary font-bold">
          <Sparkles className="h-5 w-5 text-brand-secondary" />
          SkillVox AI
        </Link>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">Reset password</h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter your registered email and Firebase will send a reset link.
        </p>

        {error && (
          <div className="mt-5">
            <StatusBanner variant="error" message={error} />
          </div>
        )}
        {sent && (
          <div className="mt-5">
            <StatusBanner
              variant="success"
              message="Password reset email sent! Check your inbox and spam folder."
            />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60 transition-colors"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Remembered your password?{" "}
          <Link to="/login" className="font-semibold text-brand-secondary hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
