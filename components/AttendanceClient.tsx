"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { StudentAttendanceSummary } from "../lib/portal-data";

export default function AttendanceClient({
  summary,
}: {
  summary: StudentAttendanceSummary;
}) {
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const filteredHistory = useMemo(() => {
    return summary.history.filter((row) => {
      if (subjectFilter !== "ALL" && row.subjectId !== subjectFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && row.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [summary.history, subjectFilter, statusFilter]);

  const lowSubjects = summary.subjects.filter((s) => s.isLowAttendance);

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <p className="text-xs font-medium text-muted">Overall Attendance</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-brand">
            {summary.overall.percentage}%
          </p>
          <p className="mt-1 text-xs text-muted">
            {summary.overall.presentCount} present / {summary.overall.totalCount}{" "}
            total lectures
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <p className="text-xs font-medium text-muted">Lowest Subject</p>
          <p className="mt-2 text-lg font-semibold text-ink">
            {summary.lowestSubject?.subjectName ?? "—"}
          </p>
          <p className="mt-1 text-xs text-muted">
            {summary.lowestSubject
              ? `${summary.lowestSubject.percentage}% (${summary.lowestSubject.presentCount}/${summary.lowestSubject.totalCount})`
              : "No records yet"}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <p className="text-xs font-medium text-muted">75% Eligibility Status</p>
          <p
            className={`mt-2 text-lg font-semibold ${
              lowSubjects.length > 0 ? "text-notice" : "text-brand"
            }`}
          >
            {lowSubjects.length > 0
              ? `${lowSubjects.length} subject warning(s)`
              : "All subjects >= 75%"}
          </p>
          <p className="mt-1 text-xs text-muted">
            Calculated live from session records
          </p>
        </div>
      </section>

      {lowSubjects.length > 0 && (
        <section
          aria-label="Low attendance warnings"
          className="rounded-2xl border border-notice/25 bg-notice-soft p-5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              size={20}
              className="mt-0.5 shrink-0 text-notice"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold text-ink">
                Low-Attendance Warning &amp; Recovery Target (75% Minimum)
              </h2>
              <ul className="list-disc space-y-1 pl-4 text-xs text-ink">
                {lowSubjects.map((s) => (
                  <li key={s.subjectId}>
                    <strong>{s.subjectName}</strong> is currently{" "}
                    <strong>{s.percentage}%</strong> ({s.presentCount}/
                    {s.totalCount}). You need to attend{" "}
                    <strong>
                      {s.classesNeededFor75} consecutive class
                      {s.classesNeededFor75 === 1 ? "" : "es"}
                    </strong>{" "}
                    without absence to reach 75%.
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 className="text-base font-semibold text-ink">
            Subject Attendance &amp; Progress Chart
          </h2>
          <div className="mt-4 space-y-4">
            {summary.subjects.map((subject) => (
              <div key={subject.subjectId} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-ink">
                      {subject.subjectName}
                    </span>
                    <span className="ml-2 text-muted">
                      ({subject.subjectCode})
                    </span>
                  </div>
                  <span
                    className={`font-semibold tabular-nums ${
                      subject.isLowAttendance ? "text-notice" : "text-brand"
                    }`}
                  >
                    {subject.presentCount}/{subject.totalCount} ·{" "}
                    {subject.percentage}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${subject.subjectName} attendance`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={subject.percentage}
                  aria-valuetext={`${subject.percentage}% attendance`}
                  className="relative h-3 w-full overflow-hidden rounded-full bg-canvas"
                >
                  <div
                    className={`h-full rounded-full transition-all ${
                      subject.isLowAttendance ? "bg-notice" : "bg-brand"
                    }`}
                    style={{ width: `${Math.min(100, subject.percentage)}%` }}
                  />
                  <div
                    title="75% minimum threshold"
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 left-[75%] w-0.5 bg-ink/40"
                  />
                </div>
                {subject.isLowAttendance && (
                  <p className="text-[11px] font-medium text-notice">
                    Needs {subject.classesNeededFor75} consecutive class(es) to
                    reach 75%
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 className="text-base font-semibold text-ink">
            Monthly Attendance Report
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2 pr-3 font-semibold">Month</th>
                  <th className="py-2 pr-3 font-semibold">Present</th>
                  <th className="py-2 pr-3 font-semibold">Absent</th>
                  <th className="py-2 pr-3 font-semibold">Total</th>
                  <th className="py-2 font-semibold">Rate</th>
                </tr>
              </thead>
              <tbody>
                {summary.monthlyReport.map((row) => (
                  <tr key={row.month} className="border-b border-line/60">
                    <td className="py-2.5 pr-3 font-semibold text-ink">
                      {row.month}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-brand">
                      {row.presentCount}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-notice">
                      {row.absentCount}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-ink">
                      {row.totalCount}
                    </td>
                    <td className="py-2.5 font-semibold tabular-nums text-ink">
                      {row.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 overflow-x-auto">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
              Subject Totals Table
            </h3>
            <table className="mt-2 w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2 pr-3 font-semibold">Subject</th>
                  <th className="py-2 pr-3 font-semibold">Present</th>
                  <th className="py-2 pr-3 font-semibold">Total</th>
                  <th className="py-2 font-semibold">%</th>
                </tr>
              </thead>
              <tbody>
                {summary.subjects.map((s) => (
                  <tr key={s.subjectId} className="border-b border-line/60">
                    <td className="py-2 pr-3 font-medium text-ink">
                      {s.subjectName}
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{s.presentCount}</td>
                    <td className="py-2 pr-3 tabular-nums">{s.totalCount}</td>
                    <td
                      className={`py-2 font-semibold tabular-nums ${
                        s.isLowAttendance ? "text-notice" : "text-brand"
                      }`}
                    >
                      {s.percentage}%
                    </td>
                  </tr>
                ))}
                <tr className="bg-canvas/70 font-semibold">
                  <td className="py-2 pr-3">TOTAL</td>
                  <td className="py-2 pr-3 tabular-nums">
                    {summary.overall.presentCount}
                  </td>
                  <td className="py-2 pr-3 tabular-nums">
                    {summary.overall.totalCount}
                  </td>
                  <td className="py-2 tabular-nums text-brand">
                    {summary.overall.percentage}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">
            Present &amp; Absent Lecture History
          </h2>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter history by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="min-h-9 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink"
            >
              <option value="ALL">All subjects</option>
              {summary.subjects.map((s) => (
                <option key={s.subjectId} value={s.subjectId}>
                  {s.subjectName}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter history by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-9 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink"
            >
              <option value="ALL">All statuses</option>
              <option value="present">Present only</option>
              <option value="absent">Absent only</option>
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2 pr-3 font-semibold">Date</th>
                <th className="py-2 pr-3 font-semibold">Subject</th>
                <th className="py-2 pr-3 font-semibold">Lecture Topic</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.map((item) => (
                <tr key={item.id} className="border-b border-line/60">
                  <td className="py-2.5 pr-3 whitespace-nowrap text-ink">
                    {item.sessionDate} · {item.startTime}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-ink">
                    {item.subjectName}
                  </td>
                  <td className="py-2.5 pr-3 text-muted">{item.topic}</td>
                  <td className="py-2.5 pr-3">
                    {item.status === "present" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 font-semibold text-brand">
                        <CheckCircle2 size={12} aria-hidden="true" />
                        Present
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-notice-soft px-2 py-0.5 font-semibold text-notice">
                        <XCircle size={12} aria-hidden="true" />
                        Absent
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-muted">{item.remarks ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
