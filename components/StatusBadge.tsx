import type { ComplaintPriority, ComplaintStatus } from "../lib/portal-schemas";

export function ComplaintStatusBadge({ status }: { status: ComplaintStatus }) {
  const styles: Record<ComplaintStatus, string> = {
    Submitted: "bg-canvas text-ink border-line",
    "Under Review": "bg-notice-soft text-notice border-notice/25",
    "In Progress": "bg-brand-soft text-brand border-brand/25",
    Resolved: "bg-brand text-white border-brand",
    Rejected: "bg-notice text-white border-notice",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: ComplaintPriority }) {
  const styles: Record<ComplaintPriority, string> = {
    Low: "bg-canvas text-muted",
    Medium: "bg-brand-soft text-brand",
    High: "bg-notice-soft text-notice",
    Urgent: "bg-notice text-white",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[priority]}`}
    >
      {priority}
    </span>
  );
}
