import { Mic, MicOff } from "lucide-react";

type VoiceButtonProps = {
  isSupported: boolean;
  isListening: boolean;
  isSubmitting: boolean;
  onStart: () => void;
  onStop: () => void;
};

export default function VoiceButton({
  isSupported,
  isListening,
  isSubmitting,
  onStart,
  onStop,
}: VoiceButtonProps) {
  const disabled = !isSupported || isSubmitting;
  const label = isListening
    ? "Stop voice input"
    : isSupported
      ? "Start voice input"
      : "Voice input unavailable in this browser";

  return (
    <span className="flex max-w-full shrink-0 flex-wrap items-center gap-2">
      {isListening && (
        <span
          aria-hidden="true"
          className="text-xs font-medium text-notice"
        >
          Listening…
        </span>
      )}
      <button
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-pressed={isListening}
        aria-describedby="voice-help"
        onClick={isListening ? onStop : onStart}
        className="flex size-11 items-center justify-center rounded-xl text-muted disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-offset-2"
      >
        {isListening ? (
          <MicOff size={19} aria-hidden="true" />
        ) : (
          <Mic size={19} aria-hidden="true" />
        )}
      </button>
      <span id="voice-help" className="sr-only" aria-live="polite">
        {isListening
          ? "Listening. Speak your request, then stop voice input."
          : isSupported
            ? "Voice input is optional. Your transcript will be placed in the message field for review."
            : "Voice input is unavailable; text input remains available."}
      </span>
    </span>
  );
}
