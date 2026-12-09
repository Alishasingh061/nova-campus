import type { FormEvent, RefObject } from "react";
import { ArrowUp } from "lucide-react";
import VoiceButton from "./VoiceButton";

type MessageInputProps = {
  value: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onValueChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isSubmitting: boolean;
  isVoiceSupported: boolean;
  isListening: boolean;
  voiceError: string | null;
  onVoiceStart: () => void;
  onVoiceStop: () => void;
};

export default function MessageInput({
  value,
  inputRef,
  onValueChange,
  onSubmit,
  isSubmitting,
  isVoiceSupported,
  isListening,
  voiceError,
  onVoiceStart,
  onVoiceStop,
}: MessageInputProps) {
  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="nova-message" className="sr-only">
        Type a message
      </label>
      <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-2 pl-4 shadow-sm focus-within:border-brand">
        <input
          ref={inputRef}
          id="nova-message"
          name="message"
          type="text"
          readOnly={isSubmitting}
          autoComplete="off"
          maxLength={2000}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          placeholder="Ask about a campus service…"
          aria-describedby="message-guidance voice-help"
          className="min-w-0 flex-1 basis-full border-0 bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted sm:basis-auto"
        />
        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
          <VoiceButton
            isSupported={isVoiceSupported}
            isListening={isListening}
            isSubmitting={isSubmitting}
            onStart={onVoiceStart}
            onStop={onVoiceStop}
          />
          <button
            type="submit"
            disabled={!value.trim() || isSubmitting}
            aria-label="Send message"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:bg-line disabled:text-muted focus-visible:outline-offset-2 motion-reduce:transition-none"
          >
            <ArrowUp size={19} aria-hidden="true" strokeWidth={2.2} />
          </button>
        </div>
      </div>
      <p
        id="message-guidance"
        className="mt-2 px-1 text-xs leading-5 text-muted"
      >
        Type or dictate a request. Speech is optional; review the transcript
        before sending.
      </p>
      {voiceError && (
        <p role="status" className="mt-1 px-1 text-xs leading-5 text-notice">
          {voiceError}
        </p>
      )}
    </form>
  );
}
