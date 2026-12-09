import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../../lib/api-helpers";
import { requireApiUser } from "../../../../lib/auth";
import { getTimetableSlots } from "../../../../lib/portal-data";
import { timetableUpdateSchema } from "../../../../lib/portal-schemas";
import { ensureSeeded } from "../../../../lib/seed";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireApiUser(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = await parseValidatedJson(request, timetableUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const db = await ensureSeeded();
  const existing = (await db
    .prepare("SELECT id FROM timetable WHERE id = ?")
    .get(id)) as { id: string } | undefined;
  if (!existing) {
    return jsonError(404, "SLOT_NOT_FOUND", "Timetable slot not found.");
  }

  const subject = (await db
    .prepare("SELECT id, faculty_id FROM subjects WHERE id = ?")
    .get(parsed.data.subjectId)) as
    | { id: string; faculty_id: string }
    | undefined;
  if (!subject) {
    return jsonError(404, "SUBJECT_NOT_FOUND", "Selected subject not found.");
  }

  await db.prepare(
    `
    UPDATE timetable
    SET subject_id = ?, faculty_id = ?, day_of_week = ?,
        start_time = ?, end_time = ?, display_time = ?,
        classroom = ?, section = ?, updated_at = ?
    WHERE id = ?
  `,
  ).run(
    subject.id,
    subject.faculty_id,
    parsed.data.dayOfWeek,
    parsed.data.startTime,
    parsed.data.endTime,
    parsed.data.displayTime,
    parsed.data.classroom,
    parsed.data.section,
    new Date().toISOString(),
    id,
  );

  return NextResponse.json({ slots: await getTimetableSlots() });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireApiUser(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureSeeded();
  const result = await db.prepare("DELETE FROM timetable WHERE id = ?").run(id);
  if (result.changes === 0) {
    return jsonError(404, "SLOT_NOT_FOUND", "Timetable slot not found.");
  }

  return NextResponse.json({ slots: await getTimetableSlots() });
}
