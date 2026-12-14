import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Loader2, Save, Upload } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  updateUserProfileRecord,
  uploadUserProfilePhoto,
} from "../../services/firestoreService";
import { StatusBanner } from "../../components/common/StatusBanner";
import type { SkillLevel } from "../../types/models";

export function ProfilePage() {
  const { user, profile, resetPassword } = useAuth();

  const [name, setName] = useState("");
  const [education, setEducation] = useState("");
  const [careerGoal, setCareerGoal] = useState("");
  const [skillLevel, setSkillLevel] = useState<SkillLevel>("beginner");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setEducation(profile.education || "");
      setCareerGoal(profile.careerGoal || "");
      setSkillLevel(profile.skillLevel || "beginner");
      setPhotoUrl(profile.photoUrl ?? null);
    } else if (user) {
      setName(user.displayName || "");
    }
  }, [profile, user]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setMessage(null);

    if (name.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      await updateUserProfileRecord(user.uid, {
        name: name.trim(),
        education: education.trim(),
        careerGoal: careerGoal.trim(),
        skillLevel,
        photoUrl,
      });
      setMessage("Profile saved and synced to Firebase.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setError(null);
    setMessage(null);
    setUploadingPhoto(true);
    try {
      const url = await uploadUserProfilePhoto(user.uid, file);
      setPhotoUrl(url);
      await updateUserProfileRecord(user.uid, { photoUrl: url });
      setMessage("Profile photo uploaded to Firebase Storage.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handlePasswordReset() {
    if (!user?.email) return;
    setError(null);
    setMessage(null);
    try {
      await resetPassword(user.email);
      setMessage(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">User Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your profile details, career goal, and Firebase-synced preferences.
        </p>
      </div>

      {message && <StatusBanner variant="success" message={message} />}
      {error && <StatusBanner variant="error" message={error} />}

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-6">
        {/* Avatar Row */}
        <div className="flex flex-wrap items-center gap-4">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={name || "User avatar"}
              className="h-16 w-16 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary text-white text-xl font-bold">
              {(name || user?.email || "U").charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              {uploadingPhoto ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploadingPhoto ? "Uploading..." : "Upload Profile Photo"}
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
            <p className="mt-1 text-xs text-slate-500">Stored in Firebase Storage</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="profile-email" className="block text-sm font-medium text-slate-700">
              Email (Firebase Auth)
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              value={user?.email || ""}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-600"
            />
          </div>

          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-education"
                className="block text-sm font-medium text-slate-700"
              >
                Education
              </label>
              <input
                id="profile-education"
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder="B.Tech / Graduate"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
              />
            </div>

            <div>
              <label htmlFor="profile-goal" className="block text-sm font-medium text-slate-700">
                Career Goal
              </label>
              <input
                id="profile-goal"
                type="text"
                value={careerGoal}
                onChange={(e) => setCareerGoal(e.target.value)}
                placeholder="Software Developer"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-level" className="block text-sm font-medium text-slate-700">
              Communication Skill Level
            </label>
            <select
              id="profile-level"
              value={skillLevel}
              onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/20"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePasswordReset}
              className="text-xs font-semibold text-brand-secondary hover:underline"
            >
              Send Password Reset Email
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
