"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save } from "lucide-react";
import type { SessionUser } from "../lib/auth";

export default function ProfileClient({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.profile?.phone ?? "");
  const [guardianName, setGuardianName] = useState(
    user.profile?.guardianName ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone: phone.trim() || null,
          guardianName: guardianName.trim() || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Could not update profile.");
        return;
      }
      setMessage("Profile saved to database.");
      router.refresh();
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="prof-name"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Full name
          </label>
          <input
            id="prof-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
        </div>
        <div>
          <label
            htmlFor="prof-email"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Email
          </label>
          <input
            id="prof-email"
            type="email"
            disabled
            value={user.email}
            className="min-h-11 w-full rounded-xl border border-line bg-canvas/50 px-3 text-sm text-muted"
          />
        </div>
        {user.profile && (
          <>
            <div>
              <label
                htmlFor="prof-phone"
                className="mb-1 block text-xs font-semibold text-ink"
              >
                Phone number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="prof-guardian"
                className="mb-1 block text-xs font-semibold text-ink"
              >
                Guardian name
              </label>
              <input
                id="prof-guardian"
                type="text"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
              />
            </div>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-notice">
          {error}
        </p>
      )}
      {message && (
        <p role="status" aria-live="polite" className="flex items-center gap-1.5 text-xs font-medium text-brand">
          <CheckCircle2 size={15} aria-hidden="true" />
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
      >
        <Save size={16} aria-hidden="true" />
        <span>{saving ? "Saving…" : "Save changes"}</span>
      </button>
    </form>
  );
}
