"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Globe, Mic, MicOff, Save } from "lucide-react";
import {
  type RoleName,
  type SupportedLanguage,
} from "../lib/portal-schemas";

const VOICE_LANGUAGES = ["en-IN", "hi-IN"] as const;
type VoiceLanguage = (typeof VOICE_LANGUAGES)[number];

const LANGUAGE_LABELS: Record<VoiceLanguage, string> = {
  "en-IN": "English (India)",
  "hi-IN": "हिन्दी (Hindi)",
};

type Props = {
  preferredLanguage: SupportedLanguage;
  voiceEnabled: boolean;
  userEmail: string;
  userRole: RoleName;
};

export default function SettingsClient({
  preferredLanguage,
  voiceEnabled,
  userEmail,
  userRole,
}: Props) {
  const router = useRouter();
  const [language, setLanguage] = useState<VoiceLanguage>(
    preferredLanguage === "hi-IN" ? "hi-IN" : "en-IN",
  );
  const [voice, setVoice] = useState(voiceEnabled);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferredLanguage: language, voiceEnabled: voice }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Could not save settings.");
        return;
      }
      setMessage("Settings saved.");
      router.refresh();
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 max-w-xl">
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
        <h2 className="text-base font-semibold text-ink">Account Information</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
            <dt className="text-muted">Email</dt>
            <dd className="font-medium text-ink">{userEmail}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
            <dt className="text-muted">Role</dt>
            <dd className="font-medium capitalize text-ink">{userRole}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
        <h2 className="text-base font-semibold text-ink">Voice &amp; Language</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="lang-select"
              className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-ink"
            >
              <Globe size={16} className="text-brand" aria-hidden="true" />
              Preferred language
            </label>
            <select
              id="lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as VoiceLanguage)}
              className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            >
              {VOICE_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {LANGUAGE_LABELS[lang]}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">
              Controls speech recognition language and spoken responses in the voice assistant.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
            <div className="flex items-center gap-2">
              {voice ? (
                <Mic size={16} className="text-brand" aria-hidden="true" />
              ) : (
                <MicOff size={16} className="text-muted" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-ink">Voice assistant</p>
                <p className="text-xs text-muted">
                  When enabled, NOVA will speak responses aloud.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={voice}
              onClick={() => setVoice((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 transition-colors ${
                voice ? "border-brand bg-brand" : "border-line bg-line"
              }`}
            >
              <span className="sr-only">{voice ? "Disable" : "Enable"} voice assistant</span>
              <span
                className={`inline-block size-4 rounded-full bg-white shadow transition-transform ${
                  voice ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs font-medium text-notice">{error}</p>
        )}
        {message && (
          <p role="status" aria-live="polite" className="mt-3 flex items-center gap-1.5 text-xs font-medium text-brand">
            <CheckCircle2 size={14} aria-hidden="true" />
            {message}
          </p>
        )}

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
        >
          <Save size={16} aria-hidden="true" />
          {saving ? "Saving…" : "Save Settings"}
        </button>
      </section>
    </div>
  );
}
