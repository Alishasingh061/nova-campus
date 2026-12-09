import type { Metadata } from "next";
import PortalShell from "../../components/PortalShell";
import ScheduleClient from "../../components/ScheduleClient";
import { requirePageUser } from "../../lib/auth";
import {
  getNotificationsForUser,
  getScheduleHighlights,
  getTimetableSlots,
} from "../../lib/portal-data";

export const metadata: Metadata = { title: "Class Schedule" };

export default async function SchedulePage() {
  const user = await requirePageUser("/schedule");
  const [notifications, slots] = await Promise.all([
    getNotificationsForUser(user.id),
    getTimetableSlots(user.profile?.section),
  ]);
  const highlights = getScheduleHighlights(slots);

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <h1 className="text-2xl font-semibold text-ink">Class Schedule</h1>
        <p data-voice-summary className="mt-1 text-sm text-muted">
          Weekly timetable, today&apos;s classes ({highlights.todayName}), upcoming
          sessions, and monthly calendar view.
        </p>
      </section>

      <ScheduleClient
        slots={slots}
        todayName={highlights.todayName}
        tomorrowName={highlights.tomorrowName}
        todayClasses={highlights.todayClasses}
        upcomingClasses={highlights.upcomingClasses}
      />
    </PortalShell>
  );
}
