import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Clock, MapPin, User } from "lucide-react";
import PortalShell from "../../components/PortalShell";
import { requirePageUser } from "../../lib/auth";
import {
  getNotificationsForUser,
  getSubjectsForUser,
} from "../../lib/portal-data";

export const metadata: Metadata = { title: "Subjects" };

export default async function SubjectsPage() {
  const user = await requirePageUser("/subjects");
  const [notifications, subjects] = await Promise.all([
    getNotificationsForUser(user.id),
    getSubjectsForUser(user),
  ]);

  return (
    <PortalShell user={user} unreadNotifications={notifications.unreadCount}>
      <section className="rounded-3xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-ink">My Subjects</h1>
            <p data-voice-summary className="mt-1 text-sm text-muted">
              You have {subjects.length} enrolled core subjects this semester.
            </p>
          </div>
          <Link
            href="/schedule"
            className="inline-flex min-h-10 items-center rounded-xl border border-line bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-brand-soft"
          >
            View Weekly Timetable
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {subjects.map((subject) => (
            <article
              key={subject.id}
              className="flex flex-col justify-between rounded-2xl border border-line bg-canvas/60 p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
                      {subject.code} · {subject.credits} Credits
                    </span>
                    <h2 className="mt-2 text-lg font-semibold text-ink">
                      {subject.name}
                    </h2>
                  </div>
                  {subject.attendance && (
                    <span
                      className={`rounded-xl px-2.5 py-1 text-sm font-semibold tabular-nums ${
                        subject.attendance.isLowAttendance
                          ? "bg-notice-soft text-notice"
                          : "bg-brand-soft text-brand"
                      }`}
                    >
                      {subject.attendance.percentage}%
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm leading-6 text-muted">
                  {subject.description}
                </p>

                <dl className="mt-4 space-y-1.5 text-xs text-ink">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-brand" aria-hidden="true" />
                    <dt className="sr-only">Faculty</dt>
                    <dd>
                      {subject.faculty.name} ({subject.faculty.designation})
                    </dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin size={14} className="text-brand" aria-hidden="true" />
                    <dt className="sr-only">Classroom</dt>
                    <dd>{subject.classroom}</dd>
                  </div>
                  <div className="flex items-start gap-2">
                    <Clock
                      size={14}
                      className="mt-0.5 text-brand"
                      aria-hidden="true"
                    />
                    <dt className="sr-only">Schedule</dt>
                    <dd>
                      {subject.schedule
                        .map((slot) => `${slot.dayOfWeek} ${slot.displayTime}`)
                        .join(" · ")}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                <span className="flex items-center gap-1.5 text-muted">
                  <BookOpen size={14} aria-hidden="true" />
                  {subject.department}
                </span>
                <Link
                  href="/attendance"
                  className="font-semibold text-brand hover:underline"
                >
                  Attendance details
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </PortalShell>
  );
}
