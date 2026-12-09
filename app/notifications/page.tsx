import type { Metadata } from "next";
import PortalShell from "../../components/PortalShell";
import NotificationsClient from "../../components/NotificationsClient";
import { requirePageUser } from "../../lib/auth";
import { getNotificationsForUser } from "../../lib/portal-data";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requirePageUser("/notifications");
  const notifications = await getNotificationsForUser(user.id);

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <h1 className="text-2xl font-semibold text-ink">Notifications</h1>
        <p data-voice-summary className="mt-1 text-sm text-muted">
          {notifications.unreadCount} unread notification{notifications.unreadCount === 1 ? "" : "s"} out of {notifications.items.length} total.
        </p>
      </section>
      <NotificationsClient
        items={notifications.items}
        unreadCount={notifications.unreadCount}
      />
    </PortalShell>
  );
}
