import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  MessageSquareWarning,
  ShieldAlert,
} from "lucide-react";
import PortalShell from "../../components/PortalShell";
import { ComplaintStatusBadge } from "../../components/StatusBadge";
import { requirePageUser } from "../../lib/auth";
import {
  getComplaintsForAdmin,
  getComplaintsForStudent,
  getNotificationsForUser,
  getPortalStats,
  getScheduleHighlights,
  getSubjectCount,
  getStudentAttendanceSummary,
  getTimetableSlots,
} from "../../lib/portal-data";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requirePageUser("/dashboard");
  const attendanceStudentId =
    user.role === "student" ? user.id : "user-demo-student";
  const [
    notifications,
    slots,
    attendance,
    complaints,
    portalStats,
    subjectCount,
  ] = await Promise.all([
    getNotificationsForUser(user.id),
    getTimetableSlots(user.profile?.section),
    getStudentAttendanceSummary(attendanceStudentId),
    user.role === "admin"
      ? getComplaintsForAdmin().then((items) => items.slice(0, 4))
      : getComplaintsForStudent(user.id).then((items) => items.slice(0, 4)),
    user.role === "admin" || user.role === "faculty"
      ? getPortalStats()
      : Promise.resolve(null),
    user.role === "student" ? getSubjectCount() : Promise.resolve(null),
  ]);
  const schedule = getScheduleHighlights(slots);

  const lowSubjects = attendance.subjects.filter((s) => s.isLowAttendance);
  const enrolledSubjectCount =
    portalStats?.totalSubjects ?? subjectCount ?? 0;

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">
              {user.role === "student"
                ? `${user.profile?.program ?? "Student Portal"} · Semester ${user.profile?.semester ?? 4}`
                : `${user.role} Workspace`}
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-ink">
              Welcome back, {user.fullName}
            </h1>
            <p
              data-voice-summary
              className="mt-1 text-sm text-muted"
            >
              Your overall attendance is {attendance.overall.percentage}%. You have{" "}
              {schedule.todayClasses.length} class
              {schedule.todayClasses.length === 1 ? "" : "es"} scheduled today (
              {schedule.todayName}) and {notifications.unreadCount} unread notification
              {notifications.unreadCount === 1 ? "" : "s"}.
            </p>
          </div>
          {(user.role === "admin" || user.role === "faculty") && (
            <Link
              href="/admin"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong"
            >
              <ShieldAlert size={16} aria-hidden="true" />
              Open Admin Dashboard
            </Link>
          )}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Link
            href="/subjects"
            className="rounded-2xl border border-line bg-canvas/70 p-4 transition-colors hover:bg-brand-soft/60"
          >
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Enrolled Subjects</span>
              <BookOpen size={17} className="text-brand" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">
              {enrolledSubjectCount}
            </p>
            <p className="mt-1 text-xs text-muted">Semester core courses</p>
          </Link>

          <Link
            href="/attendance"
            className="rounded-2xl border border-line bg-canvas/70 p-4 transition-colors hover:bg-brand-soft/60"
          >
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Overall Attendance</span>
              <CheckSquare size={17} className="text-brand" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-brand">
              {attendance.overall.percentage}%
            </p>
            <p className="mt-1 text-xs text-muted">
              {attendance.overall.presentCount} of {attendance.overall.totalCount}{" "}
              lectures attended
            </p>
          </Link>

          <Link
            href="/schedule"
            className="rounded-2xl border border-line bg-canvas/70 p-4 transition-colors hover:bg-brand-soft/60"
          >
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Today&apos;s Classes</span>
              <CalendarDays size={17} className="text-brand" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">
              {schedule.todayClasses.length}
            </p>
            <p className="mt-1 text-xs text-muted">
              Next:{" "}
              {schedule.nextClass
                ? `${schedule.nextClass.subjectName} (${schedule.nextClass.dayOfWeek})`
                : "None"}
            </p>
          </Link>

          <Link
            href="/complaints"
            className="rounded-2xl border border-line bg-canvas/70 p-4 transition-colors hover:bg-brand-soft/60"
          >
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Complaints</span>
              <MessageSquareWarning
                size={17}
                className="text-brand"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">
              {complaints.length}
            </p>
            <p className="mt-1 text-xs text-muted">
              {
                complaints.filter((c) =>
                  ["Submitted", "Under Review", "In Progress"].includes(c.status),
                ).length
              }{" "}
              active / pending
            </p>
          </Link>
        </div>

        {lowSubjects.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-notice/25 bg-notice-soft p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle
                size={18}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-notice"
              />
              <div>
                <p className="text-sm font-semibold text-ink">
                  Low Attendance Alert ({lowSubjects.length} subject
                  {lowSubjects.length === 1 ? "" : "s"} below 75%)
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {lowSubjects
                    .map(
                      (s) =>
                        `${s.subjectName}: ${s.percentage}% (${s.presentCount}/${s.totalCount}) — attend ${s.classesNeededFor75} consecutive class(es) to reach 75%`,
                    )
                    .join(" · ")}
                </p>
              </div>
            </div>
            <Link
              href="/attendance"
              className="text-xs font-semibold text-notice hover:underline"
            >
              View Attendance Report
            </Link>
          </div>
        )}
      </section>

      {portalStats && (
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 className="text-base font-semibold text-ink">
            Portal Overview ({user.role})
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-canvas p-3">
              <p className="text-xs text-muted">Registered Students</p>
              <p className="mt-1 text-xl font-semibold text-ink">
                {portalStats.totalStudents}
              </p>
            </div>
            <div className="rounded-xl bg-canvas p-3">
              <p className="text-xs text-muted">Active Users</p>
              <p className="mt-1 text-xl font-semibold text-ink">
                {portalStats.activeUsers}
              </p>
            </div>
            <div className="rounded-xl bg-canvas p-3">
              <p className="text-xs text-muted">Open Complaints</p>
              <p className="mt-1 text-xl font-semibold text-notice">
                {portalStats.openComplaints}
              </p>
            </div>
            <div className="rounded-xl bg-canvas p-3">
              <p className="text-xs text-muted">Resolved Complaints</p>
              <p className="mt-1 text-xl font-semibold text-brand">
                {portalStats.resolvedComplaints}
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              Attendance Summary
            </h2>
            <Link
              href="/attendance"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              Full report <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {attendance.subjects.map((subject) => (
              <div key={subject.subjectId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink">
                    {subject.subjectName}
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      subject.isLowAttendance ? "text-notice" : "text-brand"
                    }`}
                  >
                    {subject.presentCount}/{subject.totalCount} ({subject.percentage}
                    %)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${subject.subjectName} attendance`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={subject.percentage}
                  aria-valuetext={`${subject.percentage}% attendance`}
                  className="h-2 w-full overflow-hidden rounded-full bg-canvas"
                >
                  <div
                    className={`h-full rounded-full ${
                      subject.isLowAttendance ? "bg-notice" : "bg-brand"
                    }`}
                    style={{ width: `${Math.min(100, subject.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              Today &amp; Upcoming Classes
            </h2>
            <Link
              href="/schedule"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              Timetable <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {schedule.upcomingClasses.length === 0 ? (
              <p className="rounded-xl bg-canvas p-3 text-sm text-muted">
                No upcoming classes found.
              </p>
            ) : (
              schedule.upcomingClasses.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/60 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {slot.subjectName}
                    </p>
                    <p className="text-xs text-muted">
                      {slot.dayOfWeek} · {slot.displayTime} · {slot.classroom}
                    </p>
                  </div>
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
                    {slot.subjectCode}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              Recent Complaints
            </h2>
            <Link
              href="/complaints"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              Manage <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {complaints.length === 0 ? (
              <p className="rounded-xl bg-canvas p-3 text-sm text-muted">
                No complaints submitted yet.
              </p>
            ) : (
              complaints.map((complaint) => (
                <Link
                  key={complaint.id}
                  href={`/complaints/${complaint.id}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-line bg-canvas/60 p-3 transition-colors hover:bg-brand-soft/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {complaint.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {complaint.id} · {complaint.category}
                    </p>
                  </div>
                  <ComplaintStatusBadge status={complaint.status} />
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              Recent Notifications
            </h2>
            <Link
              href="/notifications"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              View all <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {notifications.items.slice(0, 4).map((item) => (
              <Link
                key={item.id}
                href={item.link || "/notifications"}
                className="flex items-start gap-3 rounded-xl border border-line bg-canvas/60 p-3 hover:bg-brand-soft/40"
              >
                <Bell
                  size={16}
                  aria-hidden="true"
                  className={`mt-0.5 shrink-0 ${
                    item.isRead ? "text-muted" : "text-brand"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">{item.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted">
                    {item.message}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </PortalShell>
  );
}
