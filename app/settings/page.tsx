import type { Metadata } from "next";
import PortalShell from "../../components/PortalShell";
import SettingsClient from "../../components/SettingsClient";
import { requirePageUser } from "../../lib/auth";
import { getNotificationsForUser } from "../../lib/portal-data";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requirePageUser("/settings");
  const notifications = await getNotificationsForUser(user.id);

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <h1 className="text-2xl font-semibold text-ink">Settings</h1>
        <p data-voice-summary className="mt-1 text-sm text-muted">
          Configure your language preference and voice assistant settings.
        </p>
      </section>
      <SettingsClient
        preferredLanguage={user.preferredLanguage}
        voiceEnabled={user.voiceEnabled}
        userEmail={user.email}
        userRole={user.role}
      />
    </PortalShell>
  );
}
