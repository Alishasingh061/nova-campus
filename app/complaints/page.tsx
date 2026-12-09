import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import PortalShell from "../../components/PortalShell";
import { requirePageUser } from "../../lib/auth";
import {
  getComplaintsForAdmin,
  getComplaintsForStudent,
  getNotificationsForUser,
} from "../../lib/portal-data";
import ComplaintsClient from "../../components/ComplaintsClient";

export const metadata: Metadata = { title: "Complaints" };

export default async function ComplaintsPage() {
  const user = await requirePageUser("/complaints");
  const [notifications, complaints] = await Promise.all([
    getNotificationsForUser(user.id),
    user.role === "admin"
      ? getComplaintsForAdmin()
      : getComplaintsForStudent(user.id),
  ]);

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-ink">
              {user.role === "admin" ? "All Complaints" : "My Complaints"}
            </h1>
            <p data-voice-summary className="mt-1 text-sm text-muted">
              {user.role === "admin"
                ? `${complaints.length} total complaints. ${complaints.filter((c) => ["Submitted", "Under Review", "In Progress"].includes(c.status)).length} pending.`
                : `You have submitted ${complaints.length} complaint${complaints.length === 1 ? "" : "s"}. ${complaints.filter((c) => ["Submitted", "Under Review", "In Progress"].includes(c.status)).length} pending.`}
            </p>
          </div>
          {user.role === "student" && (
            <Link
              href="/complaints/new"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong"
            >
              <Plus size={16} aria-hidden="true" />
              New Complaint
            </Link>
          )}
        </div>
      </section>

      <ComplaintsClient complaints={complaints} userRole={user.role} />
    </PortalShell>
  );
}
