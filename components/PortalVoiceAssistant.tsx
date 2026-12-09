"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Globe,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { SessionUser } from "../lib/auth";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  type ComplaintCategory,
  type ComplaintPriority,
  type SupportedLanguage,
} from "../lib/portal-schemas";
import { parseVoiceCommandResponse } from "../lib/voice-command-schema";
import useSpeechRecognition from "../hooks/useSpeechRecognition";

function subscribeNoop() {
  return () => {};
}

function getSpeechSynthesisSupport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.speechSynthesis?.speak === "function" &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

type VoiceWizardStep = "title" | "category" | "description" | "confirm";

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  "en-IN": "English (IN)",
  "en-US": "English (US)",
  "hi-IN": "हिन्दी (Hindi)",
};

export default function PortalVoiceAssistant({
  user,
}: {
  user: SessionUser;
}) {
  const router = useRouter();
  const [language, setLanguage] = useState<SupportedLanguage>(
    user.preferredLanguage === "hi-IN" ? "hi-IN" : "en-IN",
  );
  const [commandInput, setCommandInput] = useState("");
  const [statusMessage, setStatusMessage] = useState<string>(
    "Voice navigation ready. Click the microphone or type a command.",
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Guided voice complaint submission state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<VoiceWizardStep>("title");
  const [complaintTitle, setComplaintTitle] = useState("");
  const [complaintCategory, setComplaintCategory] =
    useState<ComplaintCategory>("Attendance Issues");
  const [complaintPriority, setComplaintPriority] =
    useState<ComplaintPriority>("Medium");
  const [complaintDescription, setComplaintDescription] = useState("");
  const [wizardNotice, setWizardNotice] = useState<string | null>(null);
  const [createdComplaintId, setCreatedComplaintId] = useState<string | null>(
    null,
  );
  const [isSubmittingComplaint, setIsSubmittingComplaint] = useState(false);
  const commandInProgressRef = useRef(false);

  const wizardStepRef = useRef(wizardStep);
  const wizardOpenRef = useRef(wizardOpen);
  useEffect(() => {
    wizardStepRef.current = wizardStep;
    wizardOpenRef.current = wizardOpen;
  }, [wizardOpen, wizardStep]);

  const isTtsSupported = useSyncExternalStore(
    subscribeNoop,
    getSpeechSynthesisSupport,
    () => false,
  );

  const {
    isSupported: isSttSupported,
    isListening,
    error: sttError,
    startListening,
    stopListening,
  } = useSpeechRecognition();

  function speakText(text: string, overrideLang?: SupportedLanguage) {
    if (!text) return;
    setStatusMessage(text);
    if (!isTtsSupported || !user.voiceEnabled) {
      return;
    }

    stopListening();
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = overrideLang ?? language;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = (event) => {
      setIsSpeaking(false);
      if (event.error !== "canceled" && event.error !== "interrupted") {
        setStatusMessage(
          "Speech playback failed. The response is still available as text.",
        );
      }
    };
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
      setStatusMessage(
        "Speech playback is unavailable. The response is still available as text.",
      );
    }
  }

  function stopSpeaking() {
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
    setIsSpeaking(false);
  }

  async function handleLanguageChange(nextLang: SupportedLanguage) {
    setLanguage(nextLang);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          preferredLanguage: nextLang,
          voiceEnabled: user.voiceEnabled,
        }),
      });
      if (!response.ok) {
        throw new Error("Could not save the selected voice language.");
      }
      setStatusMessage("Voice language updated.");
    } catch {
      setStatusMessage(
        "Could not save the voice language. The selection remains active for this page.",
      );
    }
  }

  function readCurrentPageSummary() {
    const main = document.querySelector("main");
    const heading = main?.querySelector("h1")?.textContent?.trim();
    const subtitle = main?.querySelector("[data-voice-summary]")?.textContent?.trim();
    const rawText = (main?.textContent ?? "").replace(/\s+/g, " ").trim();
    const excerpt = subtitle || rawText.slice(0, 320);
    const summary = heading
      ? `${heading}. ${excerpt}`
      : excerpt || "NOVA Student Portal page.";
    setStatusMessage("Reading current page summary.");
    speakText(summary);
  }

  async function submitVoiceComplaint() {
    if (isSubmittingComplaint) return;
    if (complaintTitle.trim().length < 4 || complaintDescription.trim().length < 10) {
      setWizardNotice(
        "Provide a title (at least 4 characters) and description (at least 10 characters) before confirming.",
      );
      return;
    }

    setIsSubmittingComplaint(true);
    setWizardNotice(null);
    try {
      const response = await fetch("/api/complaints", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: complaintTitle.trim(),
          category: complaintCategory,
          description: complaintDescription.trim(),
          priority: complaintPriority,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setWizardNotice(payload?.error?.message ?? "Could not submit complaint.");
        return;
      }

      const newId = payload.complaint.id as string;
      setCreatedComplaintId(newId);
      const confirmationMsg =
        language === "hi-IN"
          ? `आपकी शिकायत ${newId} सफलतापूर्वक दर्ज हो गई है।`
          : `Your complaint ${newId} has been submitted and is now tracked in your portal.`;
      setStatusMessage(confirmationMsg);
      speakText(confirmationMsg);
      router.refresh();
    } catch {
      setWizardNotice("Network error while submitting complaint.");
    } finally {
      setIsSubmittingComplaint(false);
    }
  }

  function matchCategoryFromSpeech(text: string): ComplaintCategory | null {
    const lower = text.toLowerCase();
    for (const cat of COMPLAINT_CATEGORIES) {
      if (lower.includes(cat.toLowerCase().replace(" issues", ""))) {
        return cat;
      }
    }
    if (/attendance|absent|उपस्थिति/i.test(lower)) return "Attendance Issues";
    if (/timetable|schedule|टाइमटेबल/i.test(lower)) return "Timetable Issues";
    if (/faculty|teacher|professor/i.test(lower)) return "Faculty Issues";
    if (/infra|room|water|bench/i.test(lower)) return "Infrastructure Issues";
    if (/tech|lab|wifi|system/i.test(lower)) return "Technical Issues";
    if (/exam|marks/i.test(lower)) return "Examination Issues";
    if (/academic|syllabus/i.test(lower)) return "Academic Issues";
    return null;
  }

  function handleWizardTranscript(transcript: string) {
    const step = wizardStepRef.current;
    if (/^(cancel|stop|close|रद्द)\b/i.test(transcript.trim())) {
      setWizardOpen(false);
      speakText("Complaint draft cancelled.");
      return;
    }

    if (step === "title") {
      setComplaintTitle(transcript);
      setWizardStep("category");
      speakText(
        `Title set to ${transcript}. Select or say the complaint category, for example Attendance Issues.`,
      );
      return;
    }

    if (step === "category") {
      const matched = matchCategoryFromSpeech(transcript);
      if (matched) {
        setComplaintCategory(matched);
      }
      setWizardStep("description");
      speakText(
        `Category set to ${matched ?? complaintCategory}. Please speak or type the detailed description.`,
      );
      return;
    }

    if (step === "description") {
      setComplaintDescription(transcript);
      setWizardStep("confirm");
      speakText(
        "Description recorded. Please review the recognized text and say confirm or click confirm to submit.",
      );
      return;
    }

    if (step === "confirm") {
      if (/\b(confirm|submit|yes|send)\b|हाँ|पुष्टि/i.test(transcript)) {
        void submitVoiceComplaint();
      } else {
        speakText(
          "Please say confirm to submit your complaint, or edit the text below.",
        );
      }
    }
  }

  async function processCommand(transcript: string) {
    const clean = transcript.trim();
    if (!clean) {
      setStatusMessage("Enter or speak a command before running it.");
      return;
    }

    if (wizardOpenRef.current) {
      handleWizardTranscript(clean);
      return;
    }

    if (commandInProgressRef.current) {
      return;
    }
    commandInProgressRef.current = true;
    stopListening();
    stopSpeaking();
    setIsProcessing(true);
    setStatusMessage(`Processing: "${clean}"`);

    try {
      const response = await fetch("/api/voice-command", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transcript: clean, language }),
      });

      if (!response.ok) {
        const msg = "Could not process voice command right now.";
        setStatusMessage(msg);
        speakText(msg);
        return;
      }

      const payload: unknown = await response.json();
      const parsedResponse = parseVoiceCommandResponse(payload);
      if (!parsedResponse) {
        const msg = "The command service returned an unexpected response.";
        setStatusMessage(msg);
        speakText(msg);
        return;
      }
      const { action } = parsedResponse;

      if (action.type === "read_page") {
        readCurrentPageSummary();
        return;
      }

      if (action.type === "logout") {
        speakText(action.spokenText);
        const logoutResponse = await fetch("/api/auth/logout", {
          method: "POST",
        });
        if (!logoutResponse.ok) {
          const msg = "Could not sign out right now. Please try again.";
          setStatusMessage(msg);
          speakText(msg);
          return;
        }
        router.push("/login");
        router.refresh();
        return;
      }

      if (action.type === "start_complaint_flow") {
        setCreatedComplaintId(null);
        setComplaintTitle("");
        setComplaintDescription("");
        setComplaintCategory(action.initialCategory ?? "Attendance Issues");
        setComplaintPriority("Medium");
        setWizardStep("title");
        setWizardNotice(null);
        setWizardOpen(true);
        setStatusMessage(action.spokenText);
        speakText(action.spokenText);
        return;
      }

      if (action.type === "navigate") {
        setStatusMessage(action.spokenText);
        speakText(action.spokenText);
        router.push(action.path);
        return;
      }

      if (action.type === "speak") {
        setStatusMessage(action.spokenText);
        speakText(action.spokenText);
        if (action.navigateTo) {
          router.push(action.navigateTo);
        }
        return;
      }

      setStatusMessage(action.spokenText);
      speakText(action.spokenText);
    } catch (error) {
      console.error("Voice command processing failed.", error);
      setStatusMessage("Network error while evaluating command.");
      speakText("NOVA could not reach the command service. Please try again.");
    } finally {
      commandInProgressRef.current = false;
      setIsProcessing(false);
    }
  }

  function handleMicToggle() {
    if (isListening) {
      stopListening();
      return;
    }

    stopSpeaking();
    setStatusMessage(
      language === "hi-IN"
        ? "माइक्रोफ़ोन अनुमति माँगी जा रही है..."
        : "Requesting microphone permission...",
    );
    void startListening((transcript) => {
      setCommandInput(transcript);
    }, language === "hi-IN" ? "hi-IN" : "en-IN");
  }

  return (
    <section
      aria-label="Voice controlled navigation and assistant"
      className="border-b border-line bg-surface px-4 py-3 sm:px-6"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!isSttSupported || isProcessing}
            aria-label={
              isListening
                ? "Stop voice command listening"
                : isSttSupported
                  ? "Start voice command listening"
                  : "Voice recognition unavailable in this browser"
            }
            aria-pressed={isListening}
            onClick={handleMicToggle}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
              isListening
                ? "bg-notice text-white"
                : "bg-brand text-white hover:bg-brand-strong"
            }`}
          >
            {isListening ? (
              <MicOff size={17} aria-hidden="true" />
            ) : (
              <Mic size={17} aria-hidden="true" />
            )}
            <span>{isListening ? "Stop Listening" : "Voice Command"}</span>
          </button>

          <label className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-canvas px-2.5 text-xs font-medium text-ink">
            <Globe size={15} aria-hidden="true" className="text-brand" />
            <span className="sr-only">Voice language</span>
            <select
              aria-label="Voice command language"
              value={language}
              onChange={(e) =>
                void handleLanguageChange(e.target.value as SupportedLanguage)
              }
              className="bg-transparent text-xs font-medium text-ink focus:outline-none"
            >
              {(["en-IN", "hi-IN"] as const).map((lang) => (
                <option key={lang} value={lang}>
                  {LANGUAGE_LABELS[lang]}
                </option>
              ))}
            </select>
          </label>

          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink hover:bg-brand-soft"
            >
              <VolumeX size={15} aria-hidden="true" />
              Stop Speaking
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void processCommand(commandInput);
          }}
          className="flex flex-1 items-center gap-2 lg:max-w-xl"
        >
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder={
              language === "hi-IN"
                ? 'कमांड बोलें या लिखें (जैसे "मेरी अटेंडेंस क्या है", "शिकायत दर्ज करो")'
                : 'Speak or type a command (e.g. "What is my attendance?", "File a complaint")'
            }
            aria-label="Voice command text fallback"
            className="min-h-10 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm text-ink placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={!commandInput.trim() || isProcessing}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Send size={15} aria-hidden="true" />
            <span>Run</span>
          </button>
        </form>
      </div>

      <div
        aria-live="polite"
        aria-atomic="true"
        role="status"
        className="mx-auto mt-2 flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs"
      >
        <p className="flex items-center gap-1.5 text-muted">
          <Volume2 size={14} aria-hidden="true" className="text-brand" />
          <span>{sttError || statusMessage}</span>
        </p>
        {!isSttSupported && (
          <span className="rounded-full bg-notice-soft px-2.5 py-0.5 font-medium text-notice">
            Browser microphone speech recognition unavailable — text fallback active
          </span>
        )}
      </div>

      {wizardOpen && (
        <section
          aria-labelledby="voice-complaint-heading"
          className="mx-auto mt-3 max-w-7xl rounded-2xl border border-brand/25 bg-brand-soft/60 p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="voice-complaint-heading" className="text-sm font-semibold text-ink">
                Voice-Guided Complaint Submission
              </h2>
              <p className="text-xs text-muted">
                Step: {wizardStep.toUpperCase()} — Review recognized text before
                confirming.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWizardOpen(false)}
              aria-label="Close voice complaint dialog"
              className="rounded-lg p-1.5 text-muted hover:bg-surface"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          {createdComplaintId ? (
            <div role="status" aria-live="polite" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/25 bg-surface p-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-brand">
                <CheckCircle2 size={18} aria-hidden="true" />
                Complaint {createdComplaintId} submitted!
              </p>
              <button
                type="button"
                onClick={() => {
                  setWizardOpen(false);
                  router.push(`/complaints/${createdComplaintId}`);
                }}
                className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-strong"
              >
                Track {createdComplaintId}
              </button>
            </div>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="voice-complaint-title" className="mb-1 block text-xs font-semibold text-ink">
                  1. Complaint Title
                </label>
                <input
                  id="voice-complaint-title"
                  type="text"
                  value={complaintTitle}
                  onChange={(e) => setComplaintTitle(e.target.value)}
                  placeholder="Brief title of the issue"
                  className="min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="voice-complaint-category" className="mb-1 block text-xs font-semibold text-ink">
                    2. Category
                  </label>
                  <select
                    id="voice-complaint-category"
                    value={complaintCategory}
                    onChange={(e) =>
                      setComplaintCategory(e.target.value as ComplaintCategory)
                    }
                    className="min-h-10 w-full rounded-lg border border-line bg-surface px-2 text-sm text-ink"
                  >
                    {COMPLAINT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="voice-complaint-priority" className="mb-1 block text-xs font-semibold text-ink">
                    Priority
                  </label>
                  <select
                    id="voice-complaint-priority"
                    value={complaintPriority}
                    onChange={(e) =>
                      setComplaintPriority(e.target.value as ComplaintPriority)
                    }
                    className="min-h-10 w-full rounded-lg border border-line bg-surface px-2 text-sm text-ink"
                  >
                    {COMPLAINT_PRIORITIES.map((pri) => (
                      <option key={pri} value={pri}>
                        {pri}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="voice-complaint-description" className="mb-1 block text-xs font-semibold text-ink">
                  3. Detailed Description (Review before confirming)
                </label>
                <textarea
                  id="voice-complaint-description"
                  rows={2}
                  value={complaintDescription}
                  onChange={(e) => setComplaintDescription(e.target.value)}
                  placeholder="Describe the issue clearly..."
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                />
              </div>

              {wizardNotice && (
                <p
                  role="alert"
                  className="sm:col-span-2 text-xs font-medium text-notice"
                >
                  {wizardNotice}
                </p>
              )}

              <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!isSttSupported || isListening}
                  onClick={handleMicToggle}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-55"
                >
                  <Mic size={14} aria-hidden="true" />
                  Speak {wizardStep}
                </button>
                <button
                  type="button"
                  disabled={isSubmittingComplaint}
                  onClick={() => void submitVoiceComplaint()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
                >
                  {isSubmittingComplaint
                    ? "Submitting…"
                    : "Confirm & Submit Complaint"}
                </button>
                <button
                  type="button"
                  onClick={() => setWizardOpen(false)}
                  className="min-h-10 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-canvas"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
