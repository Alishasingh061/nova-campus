import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardList } from "lucide-react";
import PortalShell from "../../../components/PortalShell";
import { ComplaintStatusBadge, PriorityBadge } from "../../../components/StatusBadge";
import { requirePageUser } from "../../../lib/auth";
import {
  getComplaintsForAdmin,
  getComplaintsForStudent,
  getNotificationsForUser,
} from "../../../lib/portal-data";

export const metadata: Metadata = { title: "Complaint Tracking" };

export default async function ComplaintTrackingPage() {
  const user = await requirePageUser("/complaints/tracking");
  const [notifications, complaints] = await Promise.all([
    getNotificationsForUser(user.id),
    user.role === "admin"
      ? getComplaintsForAdmin()
      : getComplaintsForStudent(user.id),
  ]);

  const pending = complaints.filter((c) =>
    ["Submitted", "Under Review", "In Progress"].includes(c.status),
  );
  const resolved = complaints.filter((c) =>
    ["Resolved", "Rejected"].includes(c.status),
  );

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-ink">Complaint Tracking</h1>
            <p data-voice-summary className="mt-1 text-sm text-muted">
              {pending.length} complaint{pending.length === 1 ? "" : "s"} pending ·{" "}
              {resolved.length} resolved or closed.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/complaints/new"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong"
            >
              File New Complaint
            </Link>
            <Link
              href="/complaints"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-canvas"
            >
              All Complaints
            </Link>
          </div>
        </div>
      </section>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        {(["Submitted", "Under Review", "In Progress", "Resolved"] as const).map((status) => {
          const count = complaints.filter((c) => c.status === status).length;
          return (
            <div key={status} className="rounded-2xl border border-line bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-muted">{status}</p>
              <p className="mt-2 text-2xl font-semibold text-ink">{count}</p>
              <ComplaintStatusBadge status={status} />
            </div>
          );
        })}
      </div>

      {/* Pending */}
      {pending.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <ClipboardList size={18} className="text-notice" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">
              Pending Complaints ({pending.length})
            </h2>
          </div>
          <div className="space-y-3">
            {pending.map((c) => (
              <Link
                key={c.id}
                href={`/complaints/${c.id}`}
                className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-line bg-canvas/60 p-4 transition-colors hover:bg-brand-soft/30"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-muted">{c.id}</span>
                    <span className="rounded-full bg-canvas border border-line px-2 py-0.5 text-[11px] text-muted">{c.category}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-ink">{c.title}</p>
                  {c.assignedDepartment && (
                    <p className="mt-0.5 text-xs text-muted">
                      Dept: {c.assignedDepartment}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-muted">
                    Updated {new Date(c.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <ComplaintStatusBadge status={c.status} />
                  <PriorityBadge priority={c.priority} />
                  <ArrowRight size={14} className="text-muted" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Resolved */}
      {resolved.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 className="text-base font-semibold text-ink mb-4">
            Resolved / Closed ({resolved.length})
          </h2>
          <div className="space-y-3">
            {resolved.map((c) => (
              <Link
                key={c.id}
                href={`/complaints/${c.id}`}
                className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-line bg-canvas/60 p-4 opacity-80 transition-colors hover:bg-brand-soft/30 hover:opacity-100"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-muted">{c.id}</span>
                    <span className="rounded-full bg-canvas border border-line px-2 py-0.5 text-[11px] text-muted">{c.category}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-ink">{c.title}</p>
                  {c.resolutionNotes && (
                    <p className="mt-1 text-xs text-muted line-clamp-1">
                      Resolution: {c.resolutionNotes}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <ComplaintStatusBadge status={c.status} />
                  <ArrowRight size={14} className="text-muted" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {complaints.length === 0 && (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center shadow-xs">
          <p className="text-sm font-semibold text-ink">No complaints yet</p>
          <p className="mt-1 text-xs text-muted">File a complaint to begin tracking.</p>
          <Link
            href="/complaints/new"
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong"
          >
            File a Complaint
          </Link>
        </div>
      )}
    </PortalShell>
  );
}
