"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Shield } from "lucide-react";
import type { ComplaintStatus } from "../lib/portal-schemas";
import { COMPLAINT_STATUSES } from "../lib/portal-schemas";

type Props = {
  complaintId: string;
  currentStatus: ComplaintStatus;
  currentDepartment: string | null;
};

export default function AdminComplaintActions({
  complaintId,
  currentStatus,
  currentDepartment,
}: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<ComplaintStatus>(currentStatus);
  const [department, setDepartment] = useState(currentDepartment ?? "");
  const [comment, setComment] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!comment.trim()) {
      setError("Add a comment or update note before saving.");
      return;
    }
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch(`/api/complaints/${complaintId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          status,
          assignedDepartment: department.trim() || null,
          comment: comment.trim(),
          resolutionNotes:
            status === "Resolved" || status === "Rejected"
              ? resolutionNotes.trim() || null
              : null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Could not update complaint.");
        return;
      }
      setMessage("Complaint updated. Student notified.");
      setComment("");
      router.refresh();
    } catch {
      setError("Network error while updating complaint.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-brand/20 bg-brand-soft/50 p-4 shadow-xs">
      <div className="flex items-center gap-2 mb-3">
        <Shield size={15} className="text-brand" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-ink">Admin Actions</h2>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <div>
          <label htmlFor="complaint-update-status" className="mb-1 block text-xs font-semibold text-ink">
            Update Status
          </label>
          <select
            id="complaint-update-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as ComplaintStatus)}
            className="min-h-9 w-full rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink"
          >
            {COMPLAINT_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="complaint-department" className="mb-1 block text-xs font-semibold text-ink">
            Assigned Department
          </label>
          <input
            id="complaint-department"
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="e.g. Department of Mathematics"
            className="min-h-9 w-full rounded-xl border border-line bg-surface px-3 text-xs text-ink"
          />
        </div>

        <div>
          <label htmlFor="complaint-update-note" className="mb-1 block text-xs font-semibold text-ink">
            Response / Update Note <span className="text-notice">*</span>
          </label>
          <textarea
            id="complaint-update-note"
            rows={3}
            required
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Provide a response or update note to the student…"
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
          />
        </div>

        {(status === "Resolved" || status === "Rejected") && (
          <div>
            <label htmlFor="complaint-resolution-notes" className="mb-1 block text-xs font-semibold text-ink">
              Resolution Notes
            </label>
            <textarea
              id="complaint-resolution-notes"
              rows={2}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Summarize the resolution or reason for rejection…"
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
            />
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs font-medium text-notice">{error}</p>
        )}
        {message && (
          <p role="status" aria-live="polite" className="flex items-center gap-1.5 text-xs font-medium text-brand">
            <CheckCircle2 size={14} aria-hidden="true" />
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-10 rounded-xl bg-brand text-xs font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save & Notify Student"}
        </button>
      </form>
    </section>
  );
}
