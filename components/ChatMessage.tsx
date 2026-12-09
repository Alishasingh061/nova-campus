import { Info, Sparkles, Volume2, VolumeX } from "lucide-react";

export type ChatEntry = {
  id?: string;
  role: "user" | "assistant" | "notice";
  content: string;
};

type ChatMessageProps =
  | (ChatEntry & {
      onSpeak?: () => void;
      isSpeaking?: boolean;
    })
  | { role: "loading"; content?: string };

export default function ChatMessage(props: ChatMessageProps) {
  if (props.role === "loading") {
    return (
      <li className="flex list-none items-center gap-3 pl-0 text-sm text-muted sm:pl-12">
        <span
          aria-hidden="true"
          className="flex size-8 items-center justify-center rounded-xl bg-brand-soft text-brand"
        >
          <Sparkles size={16} />
        </span>
        <span>{props.content ?? "NOVA is preparing a response…"}</span>
      </li>
    );
  }

  const isUser = props.role === "user";
  const isNotice = props.role === "notice";

  return (
    <li className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <span
        aria-hidden="true"
        className={`flex size-8 shrink-0 items-center justify-center rounded-xl text-sm font-semibold ${
          isUser
            ? "bg-brand text-white"
            : isNotice
              ? "bg-notice-soft text-notice"
              : "bg-brand-soft text-brand"
        }`}
      >
        {isUser ? "Y" : isNotice ? <Info size={16} /> : <Sparkles size={16} />}
      </span>

      <div className={`min-w-0 max-w-[88%] ${isUser ? "text-right" : ""}`}>
        <p className="mb-1.5 text-xs font-semibold text-muted">
          {isUser ? "You" : isNotice ? "Notice" : "NOVA"}
        </p>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-6 ${
            isUser
              ? "rounded-tr-md bg-brand text-white"
              : isNotice
                ? "rounded-tl-md border border-notice/20 bg-notice-soft text-notice"
                : "rounded-tl-md bg-canvas text-ink"
          }`}
        >
          <p className="whitespace-pre-wrap break-words">{props.content}</p>
        </div>
        {!isUser && !isNotice && props.onSpeak && (
          <button
            type="button"
            onClick={props.onSpeak}
            aria-label={props.isSpeaking ? "Stop speaking" : "Read response aloud"}
            className="mt-2 inline-flex min-h-10 max-w-full flex-wrap items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-brand-soft focus-visible:outline-offset-2"
          >
            {props.isSpeaking ? (
              <VolumeX size={15} aria-hidden="true" />
            ) : (
              <Volume2 size={15} aria-hidden="true" />
            )}
            {props.isSpeaking ? "Stop speaking" : "Read aloud"}
          </button>
        )}
      </div>
    </li>
  );
}
