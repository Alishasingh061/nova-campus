"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import {
  CircleHelp,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  assistantResponseSchema,
  type DemoTicketReceipt,
  type TicketPreview,
} from "../lib/api-schemas";
import { selectRelevantConversationHistory } from "../lib/conversation-context";
import { demoTicketReceiptSchema } from "../lib/api-schemas";
import AccessibilityControls from "./AccessibilityControls";
import ActionPreview from "./ActionPreview";
import ChatMessage, { type ChatEntry } from "./ChatMessage";
import MessageInput from "./MessageInput";
import ResultCard from "./ResultCard";
import useSpeechRecognition from "../hooks/useSpeechRecognition";

function subscribeToSpeechOutputCapability() {
  return () => {};
}

function getSpeechOutputSupport(): boolean {
  return (
    typeof window.speechSynthesis?.speak === "function" &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

function getServerSpeechOutputSupport(): boolean {
  return false;
}

const examplePrompts = [
  "Show my DBMS attendance",
  "Check my Operating Systems attendance",
  "My DBMS attendance looks incorrect. Help me report it.",
];

class UserFacingRequestError extends Error {}

function getApiErrorMessage(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null || !("error" in payload)) {
    return null;
  }

  const error = payload.error;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return null;
}

function createMessage(
  id: number,
  role: ChatEntry["role"],
  content: string,
): ChatEntry {
  return { id: `nova-${id}`, role, content };
}

export default function AssistantWorkspace() {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attendanceResult, setAttendanceResult] = useState<{
    subject: string;
    percentage: number;
  } | null>(null);
  const [ticketPreview, setTicketPreview] = useState<TicketPreview | null>(
    null,
  );
  const [ticketReceipt, setTicketReceipt] =
    useState<DemoTicketReceipt | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(
    null,
  );
  const nextMessageId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const confirmingRef = useRef(false);
  const isSpeechSupported = useSyncExternalStore(
    subscribeToSpeechOutputCapability,
    getSpeechOutputSupport,
    getServerSpeechOutputSupport,
  );
  const {
    isSupported: isVoiceSupported,
    isListening,
    error: voiceError,
    startListening,
    stopListening,
  } = useSpeechRecognition();

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, []);

  function appendMessage(role: ChatEntry["role"], content: string) {
    setMessages((currentMessages) => [
      ...currentMessages,
      createMessage(nextMessageId.current++, role, content),
    ]);
  }

  function stopSpeech() {
    window.speechSynthesis?.cancel();
    setSpeakingMessageId(null);
  }

  function handleSpeak(content: string, messageId: string) {
    if (!isSpeechSupported) {
      setAnnouncement(
        "Speech output is unavailable in this browser. The response is available as text.",
      );
      return;
    }

    if (speakingMessageId === messageId) {
      stopSpeech();
      setAnnouncement("Speech playback stopped.");
      return;
    }

    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => {
      setSpeakingMessageId(null);
      setAnnouncement(
        "Speech playback could not finish. The response is available as text.",
      );
    };
    setSpeakingMessageId(messageId);
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingMessageId(null);
      setAnnouncement(
        "Speech playback is unavailable. The response is available as text.",
      );
    }
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();

    if (!text) {
      setAnnouncement("Enter a message before sending.");
      inputRef.current?.focus();
      return;
    }

    if (submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    stopSpeech();

    const history = selectRelevantConversationHistory(text, messages);

    appendMessage("user", text);
    setDraft("");
    setIsSubmitting(true);
    setAnnouncement("");

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new UserFacingRequestError(
          "NOVA returned an invalid response. Please try again.",
        );
      }

      if (!response.ok) {
        throw new UserFacingRequestError(
          getApiErrorMessage(payload) ??
            "NOVA could not process that message. Please try again.",
        );
      }

      const parsedResponse = assistantResponseSchema.safeParse(payload);
      if (!parsedResponse.success) {
        throw new UserFacingRequestError(
          "NOVA returned an invalid response. Please try again.",
        );
      }

      const result = parsedResponse.data;
      if (result.type === "attendance_result") {
        setAttendanceResult(result.data);
      } else if (result.type === "ticket_preview") {
        setTicketPreview(result.preview);
        setTicketReceipt(null);
        setTicketError(null);
      }

      appendMessage("assistant", result.message);
    } catch (error) {
      const message =
        error instanceof UserFacingRequestError
          ? error.message
          : "NOVA could not reach the assistant service. Your message is ready to retry.";
      setDraft(text);
      appendMessage("notice", message);
      inputRef.current?.focus();
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  function handleVoiceStart() {
    stopSpeech();
    const existingDraft = draft.trim();
    void startListening((transcript) => {
      setDraft(existingDraft ? `${existingDraft} ${transcript}` : transcript);
      setAnnouncement("Transcript added to the message field for review.");
      inputRef.current?.focus();
    });
  }

  function handlePreviewChange(
    field: "subject" | "title" | "description",
    value: string,
  ) {
    setTicketPreview((currentPreview) =>
      currentPreview ? { ...currentPreview, [field]: value } : currentPreview,
    );
    setTicketError(null);
  }

  async function handleConfirmTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ticketPreview || confirmingRef.current) {
      return;
    }

    confirmingRef.current = true;
    setIsConfirming(true);
    setTicketError(null);
    setAnnouncement("Creating the demonstration receipt.");

    try {
      const response = await fetch("/api/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          confirmed: true,
          subject: ticketPreview.subject,
          category: ticketPreview.category,
          title: ticketPreview.title,
          description: ticketPreview.description,
        }),
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new UserFacingRequestError(
          "The confirmation service returned an invalid response. Your draft is still available.",
        );
      }

      if (!response.ok) {
        throw new UserFacingRequestError(
          getApiErrorMessage(payload) ??
            "The demo request could not be confirmed. Review the details and try again.",
        );
      }

      const parsedReceipt = demoTicketReceiptSchema.safeParse(payload);
      if (!parsedReceipt.success) {
        throw new UserFacingRequestError(
          "The confirmation service returned an invalid receipt. Your draft is still available.",
        );
      }

      setTicketReceipt(parsedReceipt.data);
      setTicketPreview(null);
      setTicketError(null);
      appendMessage(
        "assistant",
        `Demo request created with ID ${parsedReceipt.data.ticket.id}. No real college system was changed.`,
      );
    } catch (error) {
      const message =
        error instanceof UserFacingRequestError
          ? error.message
          : "The confirmation service is unavailable. Your draft is still available.";
      setTicketError(message);
    } finally {
      confirmingRef.current = false;
      setIsConfirming(false);
      setAnnouncement("");
    }
  }

  function handleCancelTicket() {
    setTicketPreview(null);
    setTicketError(null);
    appendMessage("assistant", "Draft cancelled. No demo request was submitted.");
    setAnnouncement("");
  }

  function handleClearConversation() {
    stopSpeech();
    stopListening();
    setMessages([]);
    setDraft("");
    setAttendanceResult(null);
    setTicketPreview(null);
    setTicketReceipt(null);
    setTicketError(null);
    setAnnouncement("Conversation and pending demo request cleared.");
    inputRef.current?.focus();
  }

  function handleChoosePrompt(prompt: string) {
    setDraft(prompt);
    inputRef.current?.focus();
  }

  const latestAssistantId = [...messages]
    .reverse()
    .find((message) => message.role === "assistant")?.id;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-18 max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a
            href="#main-content"
            className="sr-only rounded-lg bg-surface px-3 py-2 font-medium text-ink focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-20 focus-visible:outline-offset-2"
          >
            Skip to content
          </a>
          <div className="flex min-h-11 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white"
            >
              N
            </span>
            <span>
              <span className="block text-base font-semibold leading-5 tracking-tight">
                NOVA
              </span>
              <span className="block text-xs leading-5 text-muted">
                Campus assistant
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-canvas px-3 text-xs font-medium text-ink sm:px-4 sm:text-sm">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-notice"
              />
              Demo mode
            </span>
            <AccessibilityControls />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:pt-10 lg:px-8"
      >
        <div className="mb-7 max-w-3xl">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-brand">
            College services · demo assistant
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            What can I help you with?
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">
            Ask in your own words by voice or text. NOVA uses Gemini to
            understand supported attendance requests, asks when it needs
            clarification, and shows an editable draft before any demo request
            is confirmed. Transcripts stay editable; no real college system is
            connected.
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(18rem,0.85fr)] lg:gap-6">
          <section
            aria-labelledby="conversation-title"
            className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm"
          >
            <div className="flex min-h-16 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
                >
                  <Sparkles size={18} strokeWidth={1.8} />
                </span>
                <div className="min-w-0">
                  <h2
                    id="conversation-title"
                    className="truncate text-sm font-semibold text-ink"
                  >
                    Conversation
                  </h2>
                  <p className="text-xs text-muted">
                    Voice or text · recent context only
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClearConversation}
                disabled={isSubmitting || isConfirming}
                aria-label="Clear conversation"
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-canvas hover:text-ink disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none"
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span className="hidden sm:inline">Clear conversation</span>
                <span className="sm:hidden">Clear</span>
              </button>
            </div>

            <ol
              role="log"
              aria-label="Conversation"
              aria-live="polite"
              aria-relevant="additions"
              className="max-h-[34rem] min-h-[20rem] list-none space-y-5 overflow-y-auto px-4 py-6 sm:px-6 sm:py-7"
            >
              <ChatMessage
                role="assistant"
                content="Hi, I’m NOVA. Ask for attendance from the fictional demo dataset or request a reviewable attendance support draft. Nothing is submitted without your confirmation."
              />

              {messages.map((message) => (
                <ChatMessage
                  key={message.id}
                  {...message}
                  onSpeak={
                    message.role === "assistant" &&
                    message.id === latestAssistantId &&
                    isSpeechSupported
                      ? () => handleSpeak(message.content, message.id ?? "")
                      : undefined
                  }
                  isSpeaking={speakingMessageId === message.id}
                />
              ))}

              {isSubmitting && (
                <ChatMessage
                  role="loading"
                  content="NOVA is checking the fictional dataset or preparing a demo request…"
                />
              )}

              {messages.length === 0 && (
                <li className="list-none pl-0 sm:pl-12">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                    Example prompts
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {examplePrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => handleChoosePrompt(prompt)}
                        className="min-h-10 rounded-xl border border-line bg-surface px-3 py-2 text-left text-sm text-ink transition-colors hover:border-brand hover:bg-brand-soft focus-visible:outline-offset-2 motion-reduce:transition-none"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </li>
              )}
            </ol>

            <div className="border-t border-line bg-[#fbfcfb] px-4 py-4 sm:px-6">
              <MessageInput
                value={draft}
                inputRef={inputRef}
                onValueChange={setDraft}
                onSubmit={handleSend}
                isSubmitting={isSubmitting || isConfirming}
                isVoiceSupported={isVoiceSupported}
                isListening={isListening}
                voiceError={voiceError}
                onVoiceStart={handleVoiceStart}
                onVoiceStop={stopListening}
              />
              {!isSpeechSupported && (
                <p className="mt-2 px-1 text-xs leading-5 text-muted">
                  Spoken responses are unavailable in this browser. NOVA
                  responses remain available as text.
                </p>
              )}
              <p role="status" aria-live="polite" className="sr-only">
                {announcement}
              </p>
            </div>
          </section>

          <aside aria-labelledby="workspace-status-title" className="space-y-4">
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-notice-soft text-notice"
                >
                  <CircleHelp size={19} strokeWidth={1.8} />
                </span>
                <div className="min-w-0 break-words">
                  <h2
                    id="workspace-status-title"
                    className="text-base font-semibold text-ink"
                  >
                    Demo workspace
                  </h2>
                  <p className="mt-1 text-sm leading-5 text-muted">
                    Sample attendance · demo requests only
                  </p>
                </div>
              </div>

              <div className="divide-y divide-line">
                {attendanceResult ? (
                  <ResultCard
                    state="result"
                    subject={attendanceResult.subject}
                    percentage={attendanceResult.percentage}
                  />
                ) : (
                  <ResultCard
                    state="empty"
                    message="Ask for DBMS, Data Structures, or Operating Systems attendance."
                  />
                )}
                <ActionPreview
                  preview={ticketPreview}
                  receipt={ticketReceipt}
                  isConfirming={isConfirming}
                  error={ticketError}
                  onPreviewChange={handlePreviewChange}
                  onConfirm={handleConfirmTicket}
                  onCancel={handleCancelTicket}
                />
              </div>
            </section>

            <section className="rounded-2xl border border-brand/15 bg-brand-soft p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  size={20}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-brand"
                  strokeWidth={1.8}
                />
                <div className="min-w-0 break-words">
                  <h2 className="text-sm font-semibold text-ink">
                    Demo privacy
                  </h2>
                  <p className="mt-1.5 text-sm leading-6 text-muted">
                    Recent text context is sent to Gemini for intent
                    understanding. Attendance is read from fictional local
                    data. Messages and demo receipts are not saved to a
                    persistent database.
                  </p>
                </div>
              </div>
            </section>
          </aside>
        </div>

        <footer className="mt-8 border-t border-line pt-4 text-xs leading-5 text-muted">
          NOVA Campus · Fictional demonstration data · No college system connected
        </footer>
      </main>
    </div>
  );
}
