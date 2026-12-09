"use client";

import { useMemo, useState } from "react";
import { BellRing, CalendarDays, Clock, MapPin, User } from "lucide-react";
import { DAYS_OF_WEEK } from "../lib/portal-schemas";
import type { TimetableSlot } from "../lib/portal-data";

type ScheduleClientProps = {
  slots: TimetableSlot[];
  todayName: string;
  tomorrowName: string;
  todayClasses: TimetableSlot[];
  upcomingClasses: TimetableSlot[];
};

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export default function ScheduleClient({
  slots,
  todayName,
  tomorrowName,
  todayClasses,
  upcomingClasses,
}: ScheduleClientProps) {
  const [view, setView] = useState<"weekly" | "calendar">("weekly");
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>("ALL");

  const calendarDays = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = firstDay.getDay();
    const cells: Array<{
      dayNum: number | null;
      weekday: string;
      classes: TimetableSlot[];
      isToday: boolean;
    }> = [];

    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ dayNum: null, weekday: "", classes: [], isToday: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const weekday = WEEKDAY_NAMES[d.getDay()];
      cells.push({
        dayNum: day,
        weekday,
        classes: slots.filter((s) => s.dayOfWeek === weekday),
        isToday: day === now.getDate(),
      });
    }
    return {
      monthLabel: now.toLocaleString("en-US", {
        month: "long",
        year: "numeric",
      }),
      cells,
    };
  }, [slots]);

  const visibleDays =
    selectedDayFilter === "ALL"
      ? DAYS_OF_WEEK.filter((day) => day !== "Saturday")
      : DAYS_OF_WEEK.filter((day) => day === selectedDayFilter);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              Today&apos;s Timetable ({todayName})
            </h2>
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
              {todayClasses.length} class{todayClasses.length === 1 ? "" : "es"}
            </span>
          </div>
          <div className="mt-4 space-y-2.5">
            {todayClasses.length === 0 ? (
              <p className="rounded-xl bg-canvas p-3 text-sm text-muted">
                No lectures scheduled for {todayName}. Next classes resume on
                Monday.
              </p>
            ) : (
              todayClasses.map((slot) => (
                <div
                  key={slot.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-canvas/70 p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {slot.subjectName}{" "}
                      <span className="text-xs font-normal text-muted">
                        ({slot.subjectCode})
                      </span>
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} aria-hidden="true" />
                        {slot.displayTime}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} aria-hidden="true" />
                        {slot.classroom}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <User size={13} aria-hidden="true" />
                        {slot.facultyName}
                      </span>
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              Upcoming Classes &amp; Schedule Alerts
            </h2>
            <BellRing size={16} className="text-brand" aria-hidden="true" />
          </div>
          <div className="mt-4 space-y-2.5">
            {upcomingClasses.map((slot, index) => (
              <div
                key={`${slot.id}-${index}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/70 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {slot.subjectName}
                  </p>
                  <p className="text-xs text-muted">
                    {slot.dayOfWeek} · {slot.displayTime} · {slot.classroom}
                  </p>
                </div>
                <span className="rounded-full bg-notice-soft px-2.5 py-0.5 text-xs font-medium text-notice">
                  {index === 0 ? "Next up" : "Upcoming"}
                </span>
              </div>
            ))}
            <p className="rounded-xl bg-brand-soft/60 px-3 py-2 text-xs text-ink">
              Tomorrow ({tomorrowName}):{" "}
              {slots.filter((s) => s.dayOfWeek === tomorrowName).length > 0
                ? slots
                    .filter((s) => s.dayOfWeek === tomorrowName)
                    .map((s) => `${s.subjectName} (${s.displayTime})`)
                    .join(", ")
                : "No scheduled classes."}
            </p>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays size={18} className="text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">
              {view === "weekly"
                ? "Weekly Timetable"
                : `Calendar View — ${calendarDays.monthLabel}`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {view === "weekly" && (
              <select
                aria-label="Filter timetable by day"
                value={selectedDayFilter}
                onChange={(e) => setSelectedDayFilter(e.target.value)}
                className="min-h-9 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink"
              >
                <option value="ALL">All weekdays (Mon–Fri)</option>
                {DAYS_OF_WEEK.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            )}
            <div className="inline-flex rounded-xl border border-line bg-canvas p-1">
              <button
                type="button"
                onClick={() => setView("weekly")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  view === "weekly" ? "bg-brand text-white" : "text-ink"
                }`}
              >
                Weekly Grid
              </button>
              <button
                type="button"
                onClick={() => setView("calendar")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  view === "calendar" ? "bg-brand text-white" : "text-ink"
                }`}
              >
                Calendar View
              </button>
            </div>
          </div>
        </div>

        {view === "weekly" ? (
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {visibleDays.map((day) => {
              const daySlots = slots.filter((s) => s.dayOfWeek === day);
              return (
                <div
                  key={day}
                  className={`rounded-2xl border p-3.5 ${
                    day === todayName
                      ? "border-brand bg-brand-soft/40"
                      : "border-line bg-canvas/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-ink">{day}</h3>
                    {day === todayName && (
                      <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">
                        Today
                      </span>
                    )}
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {daySlots.length === 0 ? (
                      <p className="text-xs text-muted">No classes</p>
                    ) : (
                      daySlots.map((slot) => (
                        <div
                          key={slot.id}
                          className="rounded-xl border border-line bg-surface p-2.5"
                        >
                          <p className="text-xs font-semibold text-brand">
                            {slot.displayTime}
                          </p>
                          <p className="mt-1 text-xs font-semibold text-ink">
                            {slot.subjectName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {slot.subjectCode} · {slot.classroom}
                          </p>
                          <p className="text-[11px] text-muted">
                            {slot.facultyName}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <div className="grid min-w-[680px] grid-cols-7 gap-2">
              {WEEKDAY_NAMES.map((name) => (
                <div
                  key={name}
                  className="px-2 py-1 text-center text-xs font-semibold text-muted"
                >
                  {name.slice(0, 3)}
                </div>
              ))}
              {calendarDays.cells.map((cell, index) => (
                <div
                  key={index}
                  className={`min-h-24 rounded-xl border p-2 ${
                    cell.dayNum === null
                      ? "border-transparent bg-transparent"
                      : cell.isToday
                        ? "border-brand bg-brand-soft/50"
                        : "border-line bg-canvas/50"
                  }`}
                >
                  {cell.dayNum !== null && (
                    <>
                      <p className="text-xs font-semibold text-ink">
                        {cell.dayNum}
                      </p>
                      <div className="mt-1 space-y-1">
                        {cell.classes.map((slot) => (
                          <div
                            key={slot.id}
                            className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink shadow-2xs"
                          >
                            {slot.subjectCode} · {slot.startTime}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
