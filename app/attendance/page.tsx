import type { Metadata } from "next";
import AttendanceClient from "../../components/AttendanceClient";
import PortalShell from "../../components/PortalShell";
import { requirePageUser } from "../../lib/auth";
import {
  getNotificationsForUser,
  getStudentAttendanceSummary,
} from "../../lib/portal-data";

export const metadata: Metadata = { title: "Attendance" };

export default async function AttendancePage() {
  const user = await requirePageUser("/attendance");
  const targetStudentId =
    user.role === "student" ? user.id : "user-demo-student";
  const [notifications, summary] = await Promise.all([
    getNotificationsForUser(user.id),
    getStudentAttendanceSummary(targetStudentId),
  ]);

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <h1 className="text-2xl font-semibold text-ink">Attendance Report</h1>
        <p data-voice-summary className="mt-1 text-sm text-muted">
          Overall attendance is {summary.overall.percentage}% (
          {summary.overall.presentCount} of {summary.overall.totalCount} lectures)
          computed directly from database attendance records.
        </p>
      </section>

      <AttendanceClient summary={summary} />
    </PortalShell>
  );
}
