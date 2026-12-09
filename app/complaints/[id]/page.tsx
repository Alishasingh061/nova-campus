import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Paperclip } from "lucide-react";
import PortalShell from "../../../components/PortalShell";
import { ComplaintStatusBadge, PriorityBadge } from "../../../components/StatusBadge";
import { requirePageUser } from "../../../lib/auth";
import {
  getComplaintDetail,
  getNotificationsForUser,
} from "../../../lib/portal-data";
import AdminComplaintActions from "../../../components/AdminComplaintActions";

export const metadata: Metadata = { title: "Complaint Details" };

export default async function ComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser("/complaints");
  const { id } = await params;
  const [notifications, detail] = await Promise.all([
    getNotificationsForUser(user.id),
    getComplaintDetail(id, user),
  ]);

  if (!detail) {
    notFound();
  }

  const { complaint, updates } = detail;

  const STATUS_ORDER = [
    "Submitted",
    "Under Review",
    "In Progress",
    "Resolved",
    "Rejected",
  ] as const;

  const currentStatusIndex = STATUS_ORDER.indexOf(complaint.status as (typeof STATUS_ORDER)[number]);

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <Link
            href="/complaints"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Back to Complaints
          </Link>
        </div>

        <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-muted">{complaint.id}</span>
                <ComplaintStatusBadge status={complaint.status} />
                <PriorityBadge priority={complaint.priority} />
              </div>
              <h1 className="mt-2 text-xl font-semibold text-ink">{complaint.title}</h1>
              <p className="mt-1 text-sm text-muted">
                Category: <strong>{complaint.category}</strong>
                {" · "}Submitted by{" "}
                <strong>{user.role === "admin" ? complaint.studentName : "you"}</strong>
                {user.role === "admin" && complaint.rollNumber ? ` (${complaint.rollNumber})` : ""}
                {" · "}{new Date(complaint.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
              </p>
            </div>
          </div>

          {/* Visual Progress Tracker */}
          <div
            role="group"
            aria-label="Complaint status progress"
            className="mt-6 overflow-x-auto"
          >
            <p className="sr-only">Current complaint status: {complaint.status}</p>
            <div className="flex min-w-max items-center gap-0">
              {STATUS_ORDER.filter((s) => s !== "Rejected").map((step, index, arr) => {
                const isRejected = complaint.status === "Rejected";
                const stepIndex = STATUS_ORDER.indexOf(step);
                const isDone = !isRejected && currentStatusIndex > stepIndex;
                const isCurrent = !isRejected && currentStatusIndex === stepIndex;

                return (
                  <div key={step} className="flex items-center">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold ${
                          isDone
                            ? "border-brand bg-brand text-white"
                            : isCurrent
                              ? "border-brand bg-brand-soft text-brand"
                              : "border-line bg-canvas text-muted"
                        }`}
                      >
                        {isDone ? "✓" : index + 1}
                      </div>
                      <span
                        aria-current={isCurrent ? "step" : undefined}
                        className={`mt-1.5 text-center text-[11px] font-medium ${
                          isCurrent ? "text-brand" : isDone ? "text-ink" : "text-muted"
                        }`}
                      >
                        {step}
                      </span>
                    </div>
                    {index < arr.length - 1 && (
                      <div
                        className={`mx-1 h-0.5 w-12 ${
                          isDone ? "bg-brand" : "bg-line"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
              {complaint.status === "Rejected" && (
                <div className="ml-4 flex flex-col items-center">
                  <div className="flex size-8 items-center justify-center rounded-full border-2 border-notice bg-notice text-xs font-bold text-white">
                    ✕
                  </div>
                  <span className="mt-1.5 text-center text-[11px] font-medium text-notice">
                    Rejected
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          {/* Timeline / Updates */}
          <section className="space-y-4">
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <h2 className="text-base font-semibold text-ink">Complaint Details</h2>
              <p className="mt-3 whitespace-pre-wrap text-sm text-muted leading-6">
                {complaint.description}
              </p>
              {complaint.hasAttachment && complaint.attachmentName && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2.5 text-xs">
                  <Paperclip size={14} className="text-brand" aria-hidden="true" />
                  <span className="font-medium text-ink">{complaint.attachmentName}</span>
                  <span className="text-muted">({complaint.attachmentMime})</span>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <h2 className="text-base font-semibold text-ink">Response History &amp; Timeline</h2>
              <div className="mt-4 space-y-4">
                {updates.map((update, index) => (
                  <div key={update.id} className="relative flex gap-3">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex size-7 items-center justify-center rounded-full text-xs font-semibold ${
                          update.actorRole === "admin"
                            ? "bg-brand text-white"
                            : "bg-canvas border border-line text-ink"
                        }`}
                      >
                        {update.actorRole === "admin" ? "A" : "S"}
                      </div>
                      {index < updates.length - 1 && (
                        <div className="mt-1 w-0.5 flex-1 bg-line" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pb-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-ink">{update.actorName}</span>
                        <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] text-muted capitalize">
                          {update.actorRole}
                        </span>
                        <ComplaintStatusBadge status={update.status} />
                      </div>
                      <p className="mt-1 text-sm text-muted">{update.comment}</p>
                      {update.isResolution && complaint.resolutionNotes && (
                        <div className="mt-2 rounded-xl border border-brand/20 bg-brand-soft p-2.5 text-xs text-ink">
                          <strong>Resolution:</strong> {complaint.resolutionNotes}
                        </div>
                      )}
                      <p className="mt-1.5 text-[11px] text-muted">
                        {new Date(update.createdAt).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Sidebar */}
          <aside className="space-y-4">
            <section className="rounded-2xl border border-line bg-surface p-4 shadow-xs">
              <h2 className="text-sm font-semibold text-ink">Complaint Info</h2>
              <dl className="mt-3 space-y-2 text-xs">
                <div>
                  <dt className="text-muted">Complaint ID</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{complaint.id}</dd>
                </div>
                <div>
                  <dt className="text-muted">Category</dt>
                  <dd className="mt-0.5 font-medium text-ink">{complaint.category}</dd>
                </div>
                <div>
                  <dt className="text-muted">Priority</dt>
                  <dd className="mt-0.5">
                    <PriorityBadge priority={complaint.priority} />
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Status</dt>
                  <dd className="mt-0.5">
                    <ComplaintStatusBadge status={complaint.status} />
                  </dd>
                </div>
                {complaint.assignedDepartment && (
                  <div>
                    <dt className="text-muted">Assigned Dept.</dt>
                    <dd className="mt-0.5 font-medium text-ink">{complaint.assignedDepartment}</dd>
                  </div>
                )}
                {complaint.assignedAdminName && (
                  <div>
                    <dt className="text-muted">Assigned To</dt>
                    <dd className="mt-0.5 font-medium text-ink">{complaint.assignedAdminName}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-muted">Submitted</dt>
                  <dd className="mt-0.5 text-ink">
                    {new Date(complaint.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Last Updated</dt>
                  <dd className="mt-0.5 text-ink">
                    {new Date(complaint.updatedAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </dd>
                </div>
              </dl>
            </section>

            {user.role === "admin" && (
              <AdminComplaintActions
                complaintId={complaint.id}
                currentStatus={complaint.status}
                currentDepartment={complaint.assignedDepartment}
              />
            )}
          </aside>
        </div>
      </div>
    </PortalShell>
  );
}
