import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../lib/api-helpers";
import { requireApiUser } from "../../../lib/auth";
import { withTransaction } from "../../../lib/db";
import { getStudentAttendanceSummary } from "../../../lib/portal-data";
import { markAttendanceSchema } from "../../../lib/portal-schemas";
import { ensureSeeded } from "../../../lib/seed";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const requestedStudentId = searchParams.get("studentId")?.trim();

  if (
    requestedStudentId &&
    requestedStudentId !== auth.user.id &&
    auth.user.role === "student"
  ) {
    return jsonError(
      403,
      "FORBIDDEN",
      "Students can only view their own attendance records.",
    );
  }

  const targetStudentId =
    auth.user.role === "student"
      ? auth.user.id
      : requestedStudentId || "user-demo-student";

  const summary = await getStudentAttendanceSummary(targetStudentId);
  return NextResponse.json({ studentUserId: targetStudentId, ...summary });
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser(["faculty", "admin"]);
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedJson(request, markAttendanceSchema);
  if (!parsed.ok) return parsed.response;

  const db = await ensureSeeded();
  const subject = (await db
    .prepare("SELECT id, name, faculty_id FROM subjects WHERE id = ?")
    .get(parsed.data.subjectId)) as
    | { id: string; name: string; faculty_id: string }
    | undefined;

  if (!subject) {
    return jsonError(404, "SUBJECT_NOT_FOUND", "Subject was not found.");
  }

  const now = new Date().toISOString();

  const sessionId = await withTransaction(db, async (transaction) => {
    const existingSession = (await transaction
      .prepare(
        `
        SELECT id FROM attendance_sessions
        WHERE subject_id = ? AND session_date = ? AND start_time = ?
      `,
      )
      .get(subject.id, parsed.data.sessionDate, parsed.data.startTime)) as
      | { id: string }
      | undefined;

    const targetSessionId = existingSession?.id ?? `sess-${randomUUID()}`;

    if (!existingSession) {
      await transaction.prepare(
        `
        INSERT INTO attendance_sessions (
          id, subject_id, faculty_id, session_date, start_time, topic, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(
        targetSessionId,
        subject.id,
        subject.faculty_id,
        parsed.data.sessionDate,
        parsed.data.startTime,
        parsed.data.topic,
        auth.user.id,
        now,
      );
    } else {
      await transaction
        .prepare("UPDATE attendance_sessions SET topic = ? WHERE id = ?")
        .run(parsed.data.topic, targetSessionId);
    }

    const upsertRecord = transaction.prepare(`
      INSERT INTO attendance_records (
        id, session_id, student_user_id, status, remarks, marked_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id, student_user_id) DO UPDATE SET
        status = excluded.status,
        remarks = excluded.remarks,
        marked_by = excluded.marked_by,
        updated_at = excluded.updated_at
    `);

    for (const item of parsed.data.records) {
      await upsertRecord.run(
        `rec-${randomUUID()}`,
        targetSessionId,
        item.studentUserId,
        item.status,
        item.remarks ?? null,
        auth.user.id,
        now,
      );
    }

    return targetSessionId;
  });

  for (const item of parsed.data.records) {
    const summary = await getStudentAttendanceSummary(item.studentUserId);
    const subjectStat = summary.subjects.find(
      (s) => s.subjectId === subject.id,
    );
    if (subjectStat && subjectStat.isLowAttendance) {
      await db.prepare(
        `
        INSERT INTO notifications (
          id, user_id, type, title, message, link, is_read, created_at
        ) VALUES (?, ?, 'attendance', ?, ?, '/attendance', 0, ?)
      `,
      ).run(
        `notif-${randomUUID()}`,
        item.studentUserId,
        `Low Attendance Warning: ${subject.name}`,
        `Your ${subject.name} attendance is ${subjectStat.percentage}% (${subjectStat.presentCount}/${subjectStat.totalCount}). Attend ${subjectStat.classesNeededFor75} consecutive class(es) to reach 75%.`,
        now,
      );
    }
  }

  return NextResponse.json({
    success: true,
    sessionId,
    message: `Attendance saved for ${subject.name} on ${parsed.data.sessionDate}.`,
  });
}
