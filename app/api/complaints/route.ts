import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../lib/api-helpers";
import { requireApiUser } from "../../../lib/auth";
import {
  deleteComplaintAttachment,
  saveComplaintAttachment,
  type SavedComplaintAttachment,
} from "../../../lib/complaint-attachments";
import { withTransaction } from "../../../lib/db";
import {
  getComplaintsForAdmin,
  getComplaintsForStudent,
} from "../../../lib/portal-data";
import { createComplaintSchema } from "../../../lib/portal-schemas";
import { ensureSeeded } from "../../../lib/seed";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  if (auth.user.role === "student") {
    return NextResponse.json({
      complaints: await getComplaintsForStudent(auth.user.id),
    });
  }

  const { searchParams } = new URL(request.url);
  const complaints = await getComplaintsForAdmin({
    query: searchParams.get("q") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    category: searchParams.get("category") ?? undefined,
    priority: searchParams.get("priority") ?? undefined,
    date: searchParams.get("date") ?? undefined,
  });

  return NextResponse.json({ complaints });
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedJson(
    request,
    createComplaintSchema,
    2 * 1024 * 1024,
  );
  if (!parsed.ok) return parsed.response;

  const db = await ensureSeeded();
  const now = new Date().toISOString();
  const year = new Date().getUTCFullYear();

  let savedAttachment: SavedComplaintAttachment | null = null;
  if (parsed.data.attachmentDataUrl) {
    try {
      savedAttachment = await saveComplaintAttachment(
        db,
        parsed.data.attachmentDataUrl,
      );
    } catch (error) {
      console.error("Failed to store complaint attachment.", error);
      return jsonError(
        502,
        "ATTACHMENT_STORAGE_FAILED",
        "Could not store the complaint attachment.",
      );
    }
  }
  if (parsed.data.attachmentDataUrl && !savedAttachment) {
    return jsonError(
      400,
      "INVALID_ATTACHMENT",
      "Attachment must be a supported image or PDF under 1 MB.",
    );
  }

  let complaintId: string;
  try {
    complaintId = await withTransaction(db, async (transaction) => {
      if (transaction.dialect === "postgres") {
        await transaction
          .prepare("SELECT pg_advisory_xact_lock(hashtext(?))")
          .get(`nova-complaint-id-${year}`);
      }

      const countRow = (await transaction
        .prepare("SELECT COUNT(*) as count FROM complaints")
        .get()) as { count: number };
      let seq = Number(countRow.count) + 1;
      let candidateId = `CMP-${year}-${String(seq).padStart(4, "0")}`;
      while (
        await transaction
          .prepare("SELECT 1 FROM complaints WHERE id = ?")
          .get(candidateId)
      ) {
        seq += 1;
        candidateId = `CMP-${year}-${String(seq).padStart(4, "0")}`;
      }

      const attachmentName = savedAttachment
        ? parsed.data.attachmentName?.trim() ||
          `attachment.${savedAttachment.mime.split("/")[1]}`
        : null;

      await transaction
        .prepare(
          `
          INSERT INTO complaints (
            id, student_user_id, title, category, description, priority,
            status, assigned_department, assigned_admin_id,
            attachment_name, attachment_mime, attachment_path,
            resolution_notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'Submitted', 'Student Grievance Cell', NULL, ?, ?, ?, NULL, ?, ?)
        `,
        )
        .run(
          candidateId,
          auth.user.id,
          parsed.data.title,
          parsed.data.category,
          parsed.data.description,
          parsed.data.priority,
          attachmentName,
          savedAttachment?.mime ?? null,
          savedAttachment?.path ?? null,
          now,
          now,
        );

      await transaction
        .prepare(
          `
          INSERT INTO complaint_updates (
            id, complaint_id, actor_user_id, actor_role, status, comment, is_resolution, created_at
          ) VALUES (?, ?, ?, ?, 'Submitted', ?, 0, ?)
        `,
        )
        .run(
          `upd-${randomUUID()}`,
          candidateId,
          auth.user.id,
          auth.user.role,
          `Complaint submitted under ${parsed.data.category} with ${parsed.data.priority} priority.`,
          now,
        );

      await transaction
        .prepare(
          `
          INSERT INTO notifications (
            id, user_id, type, title, message, link, is_read, created_at
          ) VALUES (?, ?, 'complaint', ?, ?, ?, 0, ?)
        `,
        )
        .run(
          `notif-${randomUUID()}`,
          auth.user.id,
          `Complaint ${candidateId} Submitted`,
          `Your complaint "${parsed.data.title}" has been logged and routed to the Student Grievance Cell.`,
          `/complaints/${candidateId}`,
          now,
        );

      const admins = (await transaction
        .prepare(
          `
          SELECT u.id FROM users u
          JOIN roles r ON r.id = u.role_id
          WHERE r.name = 'admin' AND u.is_active = 1
        `,
        )
        .all()) as Array<{ id: string }>;

      for (const admin of admins) {
        if (admin.id === auth.user.id) continue;
        await transaction
          .prepare(
            `
            INSERT INTO notifications (
              id, user_id, type, title, message, link, is_read, created_at
            ) VALUES (?, ?, 'complaint', ?, ?, ?, 0, ?)
          `,
          )
          .run(
            `notif-${randomUUID()}`,
            admin.id,
            `New ${parsed.data.priority} Complaint: ${candidateId}`,
            `${auth.user.fullName} submitted "${parsed.data.title}" (${parsed.data.category}).`,
            `/admin?complaint=${candidateId}`,
            now,
          );
      }

      return candidateId;
    });
  } catch (error) {
    if (savedAttachment) {
      try {
        await deleteComplaintAttachment(db, savedAttachment.path);
      } catch (cleanupError) {
        console.error("Failed to clean up an unused complaint attachment.", cleanupError);
      }
    }
    console.error("Failed to create complaint.", error);
    return jsonError(
      500,
      "COMPLAINT_CREATE_FAILED",
      "Could not submit the complaint.",
    );
  }

  const created = (await getComplaintsForStudent(auth.user.id)).find(
    (item) => item.id === complaintId,
  );
  if (!created) {
    console.error(
      "Complaint was committed but could not be loaded for its response.",
      complaintId,
    );
    return jsonError(
      500,
      "COMPLAINT_RESPONSE_FAILED",
      "The complaint was submitted, but its confirmation could not be loaded.",
    );
  }

  return NextResponse.json(
    {
      success: true,
      complaint: created,
      message: `Complaint ${complaintId} submitted successfully.`,
    },
    { status: 201 },
  );
}
