import { Keyboard } from "lucide-react";

export default function AccessibilityControls() {
  return (
    <details className="relative">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:bg-canvas focus-visible:outline-offset-2 motion-reduce:transition-none [&::-webkit-details-marker]:hidden">
        <Keyboard size={17} aria-hidden="true" className="text-brand" />
        <span className="hidden sm:inline">Accessibility</span>
        <span className="sr-only sm:hidden">Accessibility information</span>
      </summary>
      <div className="absolute right-0 z-10 mt-2 w-[min(19rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-4 shadow-lg">
        <h2 className="text-sm font-semibold text-ink">
          Keyboard &amp; text access
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Tab moves between controls. Choose an example to fill the message
          field, then press Enter to send it. Voice input is optional, and each
          assistant response remains visible as text.
        </p>
        <p className="mt-2 text-sm leading-6 text-muted">
          Assistant responses include an optional read-aloud control. Use its
          stop control to end speech playback.
        </p>
      </div>
    </details>
  );
}
