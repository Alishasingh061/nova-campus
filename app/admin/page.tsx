import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  MessageSquareWarning,
  ShieldAlert,
  Users,
} from "lucide-react";
import PortalShell from "../../components/PortalShell";
import { ComplaintStatusBadge, PriorityBadge } from "../../components/StatusBadge";
import { requirePageUser } from "../../lib/auth";
import {
  getComplaintsForAdmin,
  getNotificationsForUser,
  getPortalStats,
  getTimetableSlots,
} from "../../lib/portal-data";
import AdminTimetableEditor from "../../components/AdminTimetableEditor";
import AdminAttendanceForm from "../../components/AdminAttendanceForm";

export const metadata: Metadata = { title: "Admin Dashboard" };

export default async function AdminPage() {
  const user = await requirePageUser("/admin", ["admin", "faculty"]);
  const [notifications, stats, complaints, timetableSlots] = await Promise.all([
    getNotificationsForUser(user.id),
    getPortalStats(),
    user.role === "admin" ? getComplaintsForAdmin() : Promise.resolve([]),
    getTimetableSlots(),
  ]);

  const openComplaints = complaints.filter((c) =>
    ["Submitted", "Under Review", "In Progress"].includes(c.status),
  );

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert size={20} className="text-brand" aria-hidden="true" />
              <p className="text-xs font-semibold uppercase tracking-wide text-brand">
                {user.role === "admin" ? "Admin Dashboard" : "Faculty Dashboard"}
              </p>
            </div>
            <h1 className="mt-1 text-2xl font-semibold text-ink">
              Portal Management
            </h1>
            <p data-voice-summary className="mt-1 text-sm text-muted">
              {stats.totalStudents} registered students · {stats.openComplaints} open complaints ·{" "}
              {stats.totalSubjects} subjects · {stats.activeUsers} active users.
            </p>
          </div>
        </div>

        {/* Stats grid */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-line bg-canvas/70 p-4">
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Registered Students</span>
              <Users size={17} className="text-brand" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">{stats.totalStudents}</p>
            <p className="mt-1 text-xs text-muted">Including demo student</p>
          </div>

          <div className="rounded-2xl border border-line bg-canvas/70 p-4">
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Active Users</span>
              <CheckSquare size={17} className="text-brand" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">{stats.activeUsers}</p>
            <p className="mt-1 text-xs text-muted">All roles</p>
          </div>

          <Link
            href="/complaints"
            className="rounded-2xl border border-line bg-canvas/70 p-4 hover:bg-brand-soft/60 transition-colors"
          >
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Open Complaints</span>
              <MessageSquareWarning size={17} className="text-notice" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-notice">{stats.openComplaints}</p>
            <p className="mt-1 text-xs text-muted">{stats.resolvedComplaints} resolved</p>
          </Link>

          <div className="rounded-2xl border border-line bg-canvas/70 p-4">
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Total Subjects</span>
              <BookOpen size={17} className="text-brand" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">{stats.totalSubjects}</p>
            <p className="mt-1 text-xs text-muted">Semester 4 core</p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Registered Students */}
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 className="text-base font-semibold text-ink">Registered Students</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2 pr-3 font-semibold">Name</th>
                  <th className="py-2 pr-3 font-semibold">Roll No.</th>
                  <th className="py-2 pr-3 font-semibold">Sem</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {stats.students.map((student) => (
                  <tr key={student.id} className="border-b border-line/60">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-ink">{student.fullName}</p>
                      <p className="text-muted">{student.email}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-ink">
                      {student.rollNumber ?? "—"}
                    </td>
                    <td className="py-2.5 pr-3 text-ink">
                      {student.semester ?? "—"}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          student.isActive
                            ? "bg-brand-soft text-brand"
                            : "bg-notice-soft text-notice"
                        }`}
                      >
                        {student.isDemo ? "Demo · " : ""}{student.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Open Complaints */}
        {user.role === "admin" && (
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">
                Open Complaints ({openComplaints.length})
              </h2>
              <Link
                href="/complaints"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                Manage all <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-4 space-y-2.5">
              {openComplaints.length === 0 ? (
                <p className="rounded-xl bg-canvas p-3 text-sm text-muted">
                  No open complaints. All issues resolved.
                </p>
              ) : (
                openComplaints.slice(0, 5).map((c) => (
                  <Link
                    key={c.id}
                    href={`/complaints/${c.id}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-line bg-canvas/60 p-3 hover:bg-brand-soft/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-muted">{c.id}</p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-ink">{c.title}</p>
                      <p className="text-xs text-muted">
                        {c.studentName}
                        {c.rollNumber ? ` · ${c.rollNumber}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <ComplaintStatusBadge status={c.status} />
                      <PriorityBadge priority={c.priority} />
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>
        )}
      </div>

      {/* Attendance Marking Form */}
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
        <h2 className="text-base font-semibold text-ink">Mark Attendance</h2>
        <p className="mt-1 text-sm text-muted">
          Faculty and admins can mark or correct attendance for any session.
        </p>
        <div className="mt-4">
          <AdminAttendanceForm students={stats.students} />
        </div>
      </section>

      {/* Timetable Management */}
      {user.role === "admin" && (
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 className="text-base font-semibold text-ink">Timetable Management</h2>
          <p className="mt-1 text-sm text-muted">
            View and add timetable entries. Current schedule has {timetableSlots.length} slots.
          </p>
          <div className="mt-4">
            <AdminTimetableEditor slots={timetableSlots} />
          </div>
        </section>
      )}
    </PortalShell>
  );
}
