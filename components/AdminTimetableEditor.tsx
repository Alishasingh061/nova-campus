"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, Plus } from "lucide-react";
import { DAYS_OF_WEEK, type DayOfWeek } from "../lib/portal-schemas";
import type { TimetableSlot } from "../lib/portal-data";

const SUBJECT_OPTIONS = [
  { id: "sub-fswd", label: "Full Stack Web Development (CS401)" },
  { id: "sub-java", label: "Java Programming (CS402)" },
  { id: "sub-dbms", label: "Database Management Systems (CS403)" },
  { id: "sub-os", label: "Operating Systems (CS404)" },
  { id: "sub-math2", label: "Mathematics-II (MA202)" },
];

export default function AdminTimetableEditor({ slots }: { slots: TimetableSlot[] }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [subjectId, setSubjectId] = useState("sub-fswd");
  const [day, setDay] = useState<DayOfWeek>("Monday");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [classroom, setClassroom] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function formatDisplay(start: string, end: string): string {
    const fmt = (t: string) => {
      const [hh, mm] = t.split(":");
      const h = parseInt(hh ?? "0");
      const suffix = h >= 12 ? "PM" : "AM";
      const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h;
      return `${h12}:${mm ?? "00"} ${suffix}`;
    };
    return `${fmt(start)}–${fmt(end)}`;
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!classroom.trim()) {
      setError("Enter a classroom.");
      return;
    }
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/timetable", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          subjectId,
          dayOfWeek: day,
          startTime,
          endTime,
          displayTime: formatDisplay(startTime, endTime),
          classroom: classroom.trim(),
          section: "CSE-A",
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Could not add slot.");
        return;
      }
      setMessage("Timetable slot added.");
      setShowForm(false);
      setClassroom("");
      router.refresh();
    } catch {
      setError("Network error while adding slot.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line text-muted">
              <th className="py-2 pr-3 font-semibold">Day</th>
              <th className="py-2 pr-3 font-semibold">Time</th>
              <th className="py-2 pr-3 font-semibold">Subject</th>
              <th className="py-2 pr-3 font-semibold">Classroom</th>
              <th className="py-2 font-semibold">Faculty</th>
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => (
              <tr key={slot.id} className="border-b border-line/60">
                <td className="py-2.5 pr-3 font-semibold text-ink">{slot.dayOfWeek}</td>
                <td className="py-2.5 pr-3 text-ink">{slot.displayTime}</td>
                <td className="py-2.5 pr-3 font-medium text-ink">
                  {slot.subjectName}
                  <span className="ml-1 text-muted">({slot.subjectCode})</span>
                </td>
                <td className="py-2.5 pr-3 text-ink">{slot.classroom}</td>
                <td className="py-2.5 text-muted">{slot.facultyName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!showForm ? (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-brand-soft"
        >
          <Plus size={14} aria-hidden="true" />
          Add Timetable Slot
        </button>
      ) : (
        <form onSubmit={(e) => void handleAdd(e)} className="rounded-xl border border-brand/20 bg-brand-soft/40 p-4 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <CalendarDays size={15} className="text-brand" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-ink">New Timetable Entry</h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="timetable-subject" className="mb-1 block text-xs font-semibold text-ink">Subject</label>
              <select
                id="timetable-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="min-h-9 w-full rounded-xl border border-line bg-surface px-2 text-xs text-ink"
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="timetable-day" className="mb-1 block text-xs font-semibold text-ink">Day</label>
              <select
                id="timetable-day"
                value={day}
                onChange={(e) => setDay(e.target.value as DayOfWeek)}
                className="min-h-9 w-full rounded-xl border border-line bg-surface px-2 text-xs text-ink"
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="timetable-start-time" className="mb-1 block text-xs font-semibold text-ink">Start Time</label>
              <input
                id="timetable-start-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="min-h-9 w-full rounded-xl border border-line bg-surface px-2 text-xs text-ink"
              />
            </div>
            <div>
              <label htmlFor="timetable-end-time" className="mb-1 block text-xs font-semibold text-ink">End Time</label>
              <input
                id="timetable-end-time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="min-h-9 w-full rounded-xl border border-line bg-surface px-2 text-xs text-ink"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="timetable-classroom" className="mb-1 block text-xs font-semibold text-ink">Classroom</label>
              <input
                id="timetable-classroom"
                type="text"
                required
                value={classroom}
                onChange={(e) => setClassroom(e.target.value)}
                placeholder="e.g. Lab B-302"
                className="min-h-9 w-full rounded-xl border border-line bg-surface px-3 text-xs text-ink"
              />
            </div>
          </div>

          {error && <p role="alert" className="text-xs font-medium text-notice">{error}</p>}
          {message && (
            <p role="status" aria-live="polite" className="flex items-center gap-1.5 text-xs font-medium text-brand">
              <CheckCircle2 size={13} aria-hidden="true" />{message}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
            >
              {saving ? "Adding…" : "Add Slot"}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setError(null); }}
              className="min-h-9 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-canvas"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
