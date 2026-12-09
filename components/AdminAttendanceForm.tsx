"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

type StudentRow = {
  id: string;
  fullName: string;
  email: string;
  rollNumber: string | null;
};

type Props = {
  students: StudentRow[];
};

const SUBJECT_OPTIONS = [
  { id: "sub-fswd", label: "Full Stack Web Development (CS401)" },
  { id: "sub-java", label: "Java Programming (CS402)" },
  { id: "sub-dbms", label: "Database Management Systems (CS403)" },
  { id: "sub-os", label: "Operating Systems (CS404)" },
  { id: "sub-math2", label: "Mathematics-II (MA202)" },
];

export default function AdminAttendanceForm({ students }: Props) {
  const router = useRouter();
  const [subjectId, setSubjectId] = useState("sub-fswd");
  const [sessionDate, setSessionDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [startTime, setStartTime] = useState("09:00");
  const [topic, setTopic] = useState("");
  const [records, setRecords] = useState<Record<string, "present" | "absent">>(() =>
    Object.fromEntries(students.map((s) => [s.id, "present"])),
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleStatus(studentId: string) {
    setRecords((prev) => ({
      ...prev,
      [studentId]: prev[studentId] === "present" ? "absent" : "present",
    }));
  }

  function markAll(status: "present" | "absent") {
    setRecords(Object.fromEntries(students.map((s) => [s.id, status])));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!topic.trim()) {
      setError("Enter the lecture topic.");
      return;
    }
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/attendance", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          subjectId,
          sessionDate,
          startTime,
          topic: topic.trim(),
          records: students.map((s) => ({
            studentUserId: s.id,
            status: records[s.id] ?? "present",
          })),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Could not save attendance.");
        return;
      }
      setMessage(payload.message ?? "Attendance saved.");
      setTopic("");
      router.refresh();
    } catch {
      setError("Network error while saving attendance.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="attendance-subject" className="mb-1 block text-xs font-semibold text-ink">Subject</label>
          <select
            id="attendance-subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="min-h-9 w-full rounded-xl border border-line bg-canvas px-2 text-xs text-ink"
          >
            {SUBJECT_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="attendance-date" className="mb-1 block text-xs font-semibold text-ink">Date</label>
          <input
            id="attendance-date"
            type="date"
            value={sessionDate}
            onChange={(e) => setSessionDate(e.target.value)}
            className="min-h-9 w-full rounded-xl border border-line bg-canvas px-2 text-xs text-ink"
          />
        </div>
        <div>
          <label htmlFor="attendance-start-time" className="mb-1 block text-xs font-semibold text-ink">Start Time</label>
          <input
            id="attendance-start-time"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="min-h-9 w-full rounded-xl border border-line bg-canvas px-2 text-xs text-ink"
          />
        </div>
        <div>
          <label htmlFor="attendance-topic" className="mb-1 block text-xs font-semibold text-ink">Lecture Topic</label>
          <input
            id="attendance-topic"
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. SQL Joins and Aggregations"
            className="min-h-9 w-full rounded-xl border border-line bg-canvas px-2 text-xs text-ink"
          />
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-ink">Student Attendance ({students.length})</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => markAll("present")}
              className="rounded-lg border border-brand/30 bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white"
            >
              Mark All Present
            </button>
            <button
              type="button"
              onClick={() => markAll("absent")}
              className="rounded-lg border border-notice/30 bg-notice-soft px-2.5 py-1 text-[11px] font-semibold text-notice hover:bg-notice hover:text-white"
            >
              Mark All Absent
            </button>
          </div>
        </div>
        <div className="max-h-60 overflow-y-auto rounded-xl border border-line bg-canvas">
          {students.map((student, index) => (
            <label
              key={student.id}
              className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-xs ${
                index < students.length - 1 ? "border-b border-line/60" : ""
              } hover:bg-brand-soft/30`}
            >
              <div>
                <p className="font-semibold text-ink">{student.fullName}</p>
                <p className="text-muted">
                  {student.rollNumber ?? student.email}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    records[student.id] === "present"
                      ? "bg-brand-soft text-brand"
                      : "bg-notice-soft text-notice"
                  }`}
                >
                  {records[student.id] === "present" ? "Present" : "Absent"}
                </span>
                <input
                  type="checkbox"
                  checked={records[student.id] === "present"}
                  onChange={() => toggleStatus(student.id)}
                  className="h-4 w-4 cursor-pointer accent-brand"
                />
              </div>
            </label>
          ))}
        </div>
      </div>

      {error && <p role="alert" className="text-xs font-medium text-notice">{error}</p>}
      {message && (
        <p role="status" aria-live="polite" className="flex items-center gap-1.5 text-xs font-medium text-brand">
          <CheckCircle2 size={14} aria-hidden="true" />{message}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save Attendance"}
      </button>
    </form>
  );
}
