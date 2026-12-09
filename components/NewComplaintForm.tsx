"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Paperclip, X } from "lucide-react";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  type ComplaintCategory,
  type ComplaintPriority,
} from "../lib/portal-schemas";

export default function NewComplaintForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ComplaintCategory>("Academic Issues");
  const [priority, setPriority] = useState<ComplaintPriority>("Medium");
  const [description, setDescription] = useState("");
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [attachmentMime, setAttachmentMime] = useState<string | null>(null);
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setError("Attachment must be under 1 MB.");
      return;
    }
    setAttachmentName(file.name);
    setAttachmentMime(file.type);
    const reader = new FileReader();
    reader.onload = () => {
      setAttachmentDataUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
    setError(null);
  }

  function clearAttachment() {
    setAttachmentName(null);
    setAttachmentMime(null);
    setAttachmentDataUrl(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setError("Description must be at least 10 characters.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/complaints", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          description: description.trim(),
          priority,
          attachmentName: attachmentName ?? undefined,
          attachmentMime: attachmentMime ?? undefined,
          attachmentDataUrl: attachmentDataUrl ?? undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Could not submit complaint.");
        return;
      }
      setCreatedId(payload.complaint.id as string);
      router.refresh();
    } catch {
      setError("Network error while submitting complaint.");
    } finally {
      setSubmitting(false);
    }
  }

  if (createdId) {
    return (
      <section className="rounded-2xl border border-brand/20 bg-brand-soft p-8 text-center shadow-xs">
        <CheckCircle2 size={40} className="mx-auto text-brand" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-semibold text-ink">Complaint Submitted!</h2>
        <p className="mt-1 text-sm text-muted">
          Your complaint <strong>{createdId}</strong> has been logged and routed to the Student Grievance Cell.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => router.push(`/complaints/${createdId}`)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-strong"
          >
            <ArrowRight size={16} aria-hidden="true" />
            Track {createdId}
          </button>
          <button
            type="button"
            onClick={() => {
              setCreatedId(null);
              setTitle("");
              setDescription("");
              setCategory("Academic Issues");
              setPriority("Medium");
              clearAttachment();
            }}
            className="inline-flex min-h-10 items-center rounded-xl border border-line bg-surface px-5 text-sm font-medium text-ink hover:bg-canvas"
          >
            File Another
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <div>
          <label htmlFor="cmp-title" className="mb-1.5 block text-sm font-semibold text-ink">
            Complaint Title <span className="text-notice">*</span>
          </label>
          <input
            id="cmp-title"
            type="text"
            required
            minLength={4}
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Brief description of the issue"
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cmp-category" className="mb-1.5 block text-sm font-semibold text-ink">
              Category <span className="text-notice">*</span>
            </label>
            <select
              id="cmp-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
              className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            >
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cmp-priority" className="mb-1.5 block text-sm font-semibold text-ink">
              Priority
            </label>
            <select
              id="cmp-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
              className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            >
              {COMPLAINT_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="cmp-desc" className="mb-1.5 block text-sm font-semibold text-ink">
            Detailed Description <span className="text-notice">*</span>
          </label>
          <textarea
            id="cmp-desc"
            required
            rows={5}
            minLength={10}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue in detail. Include dates, times, subject codes, or any relevant context…"
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-3 text-sm text-ink"
          />
          <p className="mt-1 text-right text-xs text-muted">{description.length}/2000</p>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-ink">
            Attachment (optional — image or PDF, max 1 MB)
          </label>
          {attachmentName ? (
            <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3.5 py-2.5">
              <Paperclip size={15} className="text-brand" aria-hidden="true" />
              <span className="flex-1 text-sm text-ink">{attachmentName}</span>
              <button
                type="button"
                onClick={clearAttachment}
                className="text-muted hover:text-notice"
                aria-label="Remove attachment"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <label
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line bg-canvas px-3.5 text-sm text-muted hover:border-brand hover:text-brand"
              htmlFor="cmp-file"
            >
              <Paperclip size={15} aria-hidden="true" />
              Click to attach a file
              <input
                id="cmp-file"
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-notice-soft px-3 py-2 text-xs font-medium text-notice">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
          >
            <ArrowRight size={16} aria-hidden="true" />
            {submitting ? "Submitting…" : "Submit Complaint"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/complaints")}
            className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-canvas"
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
