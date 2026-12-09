import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../../lib/api-helpers";
import { requireApiUser } from "../../../../lib/auth";
import { withTransaction } from "../../../../lib/db";
import { getComplaintDetail } from "../../../../lib/portal-data";
import { updateComplaintAdminSchema } from "../../../../lib/portal-schemas";
import { ensureSeeded } from "../../../../lib/seed";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const detail = await getComplaintDetail(id, auth.user);
  if (!detail) {
    return jsonError(
      404,
      "COMPLAINT_NOT_FOUND",
      "Complaint was not found or you do not have access to it.",
    );
  }

  return NextResponse.json(detail);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireApiUser(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = await parseValidatedJson(request, updateComplaintAdminSchema);
  if (!parsed.ok) return parsed.response;

  const db = await ensureSeeded();
  const existing = (await db
    .prepare(
      `
      SELECT id, student_user_id, title, status, assigned_department, assigned_admin_id, resolution_notes
      FROM complaints
      WHERE id = ?
      LIMIT 1
    `,
    )
    .get(id)) as
    | {
        id: string;
        student_user_id: string;
        title: string;
        status: string;
        assigned_department: string | null;
        assigned_admin_id: string | null;
        resolution_notes: string | null;
      }
    | undefined;

  if (!existing) {
    return jsonError(404, "COMPLAINT_NOT_FOUND", "Complaint not found.");
  }

  const now = new Date().toISOString();
  const nextResolutionNotes =
    parsed.data.resolutionNotes !== undefined
      ? parsed.data.resolutionNotes
      : parsed.data.status === "Resolved" || parsed.data.status === "Rejected"
        ? parsed.data.comment
        : existing.resolution_notes;

  const nextDepartment =
    parsed.data.assignedDepartment !== undefined
      ? parsed.data.assignedDepartment
      : existing.assigned_department;

  const nextAssignedAdminId =
    parsed.data.assignedAdminId !== undefined
      ? parsed.data.assignedAdminId
      : existing.assigned_admin_id ?? auth.user.id;

  await withTransaction(db, async (transaction) => {
    await transaction.prepare(
      `
      UPDATE complaints
      SET status = ?,
          assigned_department = ?,
          assigned_admin_id = ?,
          resolution_notes = ?,
          updated_at = ?
      WHERE id = ?
    `,
    ).run(
      parsed.data.status,
      nextDepartment,
      nextAssignedAdminId,
      nextResolutionNotes,
      now,
      id,
    );

    await transaction.prepare(
      `
      INSERT INTO complaint_updates (
        id, complaint_id, actor_user_id, actor_role, status, comment, is_resolution, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    ).run(
      `upd-${randomUUID()}`,
      id,
      auth.user.id,
      auth.user.role,
      parsed.data.status,
      parsed.data.comment,
      parsed.data.status === "Resolved" ? 1 : 0,
      now,
    );

    await transaction.prepare(
      `
      INSERT INTO notifications (
        id, user_id, type, title, message, link, is_read, created_at
      ) VALUES (?, ?, 'complaint', ?, ?, ?, 0, ?)
    `,
    ).run(
      `notif-${randomUUID()}`,
      existing.student_user_id,
      `Complaint ${id}: ${parsed.data.status}`,
      `Status updated to "${parsed.data.status}" for "${existing.title}". ${parsed.data.comment}`,
      `/complaints/${id}`,
      now,
    );
  });

  const detail = await getComplaintDetail(id, auth.user);
  return NextResponse.json({ success: true, ...detail });
}
