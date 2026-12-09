import type { FormEvent } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { demoAttendance } from "../lib/demo-data";
import type { DemoTicketReceipt, TicketPreview } from "../lib/api-schemas";

type EditableTicketField = "subject" | "title" | "description";

type ActionPreviewProps = {
  preview: TicketPreview | null;
  receipt: DemoTicketReceipt | null;
  isConfirming: boolean;
  error: string | null;
  onPreviewChange: (field: EditableTicketField, value: string) => void;
  onConfirm: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
};

export default function ActionPreview({
  preview,
  receipt,
  isConfirming,
  error,
  onPreviewChange,
  onConfirm,
  onCancel,
}: ActionPreviewProps) {
  return (
    <section aria-labelledby="action-preview-title" className="py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3
          id="action-preview-title"
          className="text-sm font-semibold text-ink"
        >
          Support request
        </h3>
        <span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-muted">
          {receipt ? "Demo receipt" : preview ? "Review required" : "Demo only"}
        </span>
      </div>
      {receipt ? (
        <div className="mt-3 rounded-xl border border-brand/20 bg-brand-soft p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2
              size={19}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-brand"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                Demonstration request created
              </p>
              <p className="mt-2 break-all text-sm font-medium text-ink">
                Ticket ID: {receipt.ticket.id}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted">
                {receipt.message}
              </p>
            </div>
          </div>
        </div>
      ) : preview ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm(event);
          }}
          className="mt-3 space-y-3 rounded-xl border border-notice/25 bg-notice-soft p-4"
          aria-label="Review demo support request"
        >
          <p id="ticket-preview-note" className="text-xs leading-5 text-muted">
            Review or edit these fictional demo details. Nothing is submitted
            until you confirm.
          </p>
          <fieldset disabled={isConfirming} className="space-y-3">
            <legend className="sr-only">Edit demo request details</legend>
            <div>
              <label
                htmlFor="ticket-subject"
                className="mb-1 block text-xs font-semibold text-ink"
              >
                Subject
              </label>
              <select
                id="ticket-subject"
                value={preview.subject}
                onChange={(event) =>
                  onPreviewChange("subject", event.target.value)
                }
                required
                className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
              >
                {demoAttendance.map((record) => (
                  <option key={record.subject} value={record.subject}>
                    {record.subject}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-muted">
              Category: <span className="font-medium text-ink">Attendance issue</span>
            </p>
            <div>
              <label
                htmlFor="ticket-title"
                className="mb-1 block text-xs font-semibold text-ink"
              >
                Request title
              </label>
              <input
                id="ticket-title"
                type="text"
                value={preview.title}
                onChange={(event) =>
                  onPreviewChange("title", event.target.value)
                }
                maxLength={120}
                required
                className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="ticket-description"
                className="mb-1 block text-xs font-semibold text-ink"
              >
                Description
              </label>
              <textarea
                id="ticket-description"
                value={preview.description}
                onChange={(event) =>
                  onPreviewChange("description", event.target.value)
                }
                maxLength={1_000}
                rows={4}
                required
                className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm leading-5 text-ink"
              />
            </div>
          </fieldset>
          {error && (
            <p role="alert" className="text-sm font-medium text-notice">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={
                isConfirming ||
                !preview.subject.trim() ||
                !preview.title.trim() ||
                !preview.description.trim()
              }
              className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isConfirming ? "Creating demo receipt…" : "Confirm demo request"}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={isConfirming}
              className="min-h-11 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel request
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex items-start gap-3 rounded-xl border border-dashed border-line bg-canvas/70 p-3.5">
          <ShieldCheck
            size={17}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-muted"
          />
          <p className="text-sm leading-5 text-muted">
            Ask NOVA to report an attendance issue to prepare an editable demo
            request. A separate confirmation is required.
          </p>
        </div>
      )}
    </section>
  );
}
