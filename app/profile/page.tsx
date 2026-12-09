import type { Metadata } from "next";
import PortalShell from "../../components/PortalShell";
import ProfileClient from "../../components/ProfileClient";
import { requirePageUser } from "../../lib/auth";
import { getNotificationsForUser } from "../../lib/portal-data";

export const metadata: Metadata = { title: "My Profile" };

export default async function ProfilePage() {
  const user = await requirePageUser("/profile");
  const notifications = await getNotificationsForUser(user.id);

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <h1 className="text-2xl font-semibold text-ink">My Profile</h1>
        <p data-voice-summary className="mt-1 text-sm text-muted">
          Account details for {user.fullName} ({user.role}
          {user.profile ? `, Roll Number ${user.profile.rollNumber}` : ""}).
        </p>

        {user.profile && (
          <div className="mt-5 grid gap-3 rounded-2xl border border-line bg-canvas/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-muted">Roll Number</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">
                {user.profile.rollNumber}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">Program</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">
                {user.profile.program}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">Semester &amp; Section</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">
                Semester {user.profile.semester} · {user.profile.section}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">Faculty Advisor</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">
                {user.profile.advisorName ?? "Assigned"}
              </p>
            </div>
          </div>
        )}

        <div className="mt-6">
          <ProfileClient user={user} />
        </div>
      </section>
    </PortalShell>
  );
}
