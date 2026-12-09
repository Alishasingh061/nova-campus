import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../lib/api-helpers";
import { requireApiUser } from "../../../lib/auth";
import { getScheduleHighlights, getTimetableSlots } from "../../../lib/portal-data";
import { timetableUpdateSchema } from "../../../lib/portal-schemas";
import { ensureSeeded } from "../../../lib/seed";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const slots = await getTimetableSlots(auth.user.profile?.section);
  const highlights = getScheduleHighlights(slots);
  return NextResponse.json({ slots, ...highlights });
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser(["admin"]);
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedJson(request, timetableUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const db = await ensureSeeded();
  const subject = (await db
    .prepare("SELECT id, faculty_id FROM subjects WHERE id = ?")
    .get(parsed.data.subjectId)) as
    | { id: string; faculty_id: string }
    | undefined;

  if (!subject) {
    return jsonError(404, "SUBJECT_NOT_FOUND", "Selected subject was not found.");
  }

  const id = `tt-${randomUUID()}`;
  const now = new Date().toISOString();

  await db.prepare(
    `
    INSERT INTO timetable (
      id, subject_id, faculty_id, day_of_week, start_time, end_time,
      display_time, classroom, section, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    id,
    subject.id,
    subject.faculty_id,
    parsed.data.dayOfWeek,
    parsed.data.startTime,
    parsed.data.endTime,
    parsed.data.displayTime,
    parsed.data.classroom,
    parsed.data.section,
    now,
  );

  return NextResponse.json(
    { id, slots: await getTimetableSlots() },
    { status: 201 },
  );
}
