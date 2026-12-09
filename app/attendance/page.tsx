import AttendanceClient from "../../components/AttendanceClient";
import PortalShell from "../../components/PortalShell";
import { requirePageUser } from "../../lib/auth";
import {
  getNotificationsForUser,
  getStudentAttendanceSummary,
} from "../../lib/portal-data";

export default async function AttendancePage() {
  const user = await requirePageUser("/attendance");
  const notifications = await getNotificationsForUser(user.id);
  const targetStudentId =
    user.role === "student" ? user.id : "user-demo-student";
  const summary = await getStudentAttendanceSummary(targetStudentId);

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
