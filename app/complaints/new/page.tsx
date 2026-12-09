import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PortalShell from "../../../components/PortalShell";
import NewComplaintForm from "../../../components/NewComplaintForm";
import { requirePageUser } from "../../../lib/auth";
import { getNotificationsForUser } from "../../../lib/portal-data";

export const metadata: Metadata = { title: "New Complaint" };

export default async function NewComplaintPage() {
  const user = await requirePageUser("/complaints/new");
  if (user.role !== "student") {
    redirect("/complaints");
  }
  const notifications = await getNotificationsForUser(user.id);

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <h1 className="text-2xl font-semibold text-ink">File a Complaint</h1>
        <p data-voice-summary className="mt-1 text-sm text-muted">
          Submit a new complaint or grievance. You can also use voice to file — click the microphone button above.
        </p>
      </section>
      <NewComplaintForm />
    </PortalShell>
  );
}
