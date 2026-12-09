import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../lib/api-helpers";
import { requireApiUser } from "../../../lib/auth";
import { withTransaction } from "../../../lib/db";
import {
  getComplaintsForAdmin,
  getComplaintsForStudent,
} from "../../../lib/portal-data";
import { createComplaintSchema } from "../../../lib/portal-schemas";
import { ensureSeeded } from "../../../lib/seed";

export const runtime = "nodejs";

const ALLOWED_ATTACHMENT_MIMES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

function saveComplaintAttachment(
  complaintId: string,
  dataUrl: string,
): { mime: string; relativePath: string } | null {
  const match = dataUrl.match(
    /^data:(image\/png|image\/jpeg|image\/webp|application\/pdf);base64,([A-Za-z0-9+/=]+)$/,
  );
  if (!match) {
    return null;
  }

  const mime = match[1];
  const ext = ALLOWED_ATTACHMENT_MIMES[mime];
  if (!ext) {
    return null;
  }

  const bytes = Buffer.from(match[2], "base64");
  if (bytes.byteLength === 0 || bytes.byteLength > 1024 * 1024) {
    return null;
  }

  const uploadsDir = path.resolve(process.cwd(), "data", "uploads");
  mkdirSync(uploadsDir, { recursive: true });
  const fileName = `${complaintId}.${ext}`;
  writeFileSync(path.join(uploadsDir, fileName), bytes);
  return { mime, relativePath: fileName };
}

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  if (auth.user.role === "student") {
    return NextResponse.json({
      complaints: getComplaintsForStudent(auth.user.id),
    });
  }

  const { searchParams } = new URL(request.url);
  const complaints = getComplaintsForAdmin({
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

  const db = ensureSeeded();
  const now = new Date().toISOString();
  const year = new Date().getUTCFullYear();

  const complaintId = withTransaction(db, () => {
    const countRow = db
      .prepare("SELECT COUNT(*) as count FROM complaints")
      .get() as { count: number };
    let seq = countRow.count + 1;
    let candidateId = `CMP-${year}-${String(seq).padStart(4, "0")}`;
    while (
      db.prepare("SELECT 1 FROM complaints WHERE id = ?").get(candidateId)
    ) {
      seq += 1;
      candidateId = `CMP-${year}-${String(seq).padStart(4, "0")}`;
    }

    let attachmentName: string | null = null;
    let attachmentMime: string | null = null;
    let attachmentPath: string | null = null;

    if (parsed.data.attachmentDataUrl) {
      const saved = saveComplaintAttachment(
        candidateId,
        parsed.data.attachmentDataUrl,
      );
      if (!saved) {
        throw new Error("INVALID_ATTACHMENT");
      }
      attachmentName = parsed.data.attachmentName?.trim() || `attachment.${saved.mime.split("/")[1]}`;
      attachmentMime = saved.mime;
      attachmentPath = saved.relativePath;
    }

    db.prepare(
      `
      INSERT INTO complaints (
        id, student_user_id, title, category, description, priority,
        status, assigned_department, assigned_admin_id,
        attachment_name, attachment_mime, attachment_path,
        resolution_notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'Submitted', 'Student Grievance Cell', NULL, ?, ?, ?, NULL, ?, ?)
    `,
    ).run(
      candidateId,
      auth.user.id,
      parsed.data.title,
      parsed.data.category,
      parsed.data.description,
      parsed.data.priority,
      attachmentName,
      attachmentMime,
      attachmentPath,
      now,
      now,
    );

    db.prepare(
      `
      INSERT INTO complaint_updates (
        id, complaint_id, actor_user_id, actor_role, status, comment, is_resolution, created_at
      ) VALUES (?, ?, ?, ?, 'Submitted', ?, 0, ?)
    `,
    ).run(
      `upd-${randomUUID()}`,
      candidateId,
      auth.user.id,
      auth.user.role,
      `Complaint submitted under ${parsed.data.category} with ${parsed.data.priority} priority.`,
      now,
    );

    db.prepare(
      `
      INSERT INTO notifications (
        id, user_id, type, title, message, link, is_read, created_at
      ) VALUES (?, ?, 'complaint', ?, ?, ?, 0, ?)
    `,
    ).run(
      `notif-${randomUUID()}`,
      auth.user.id,
      `Complaint ${candidateId} Submitted`,
      `Your complaint "${parsed.data.title}" has been logged and routed to the Student Grievance Cell.`,
      `/complaints/${candidateId}`,
      now,
    );

    const admins = db
      .prepare(
        `
        SELECT u.id FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE r.name = 'admin' AND u.is_active = 1
      `,
      )
      .all() as Array<{ id: string }>;

    for (const admin of admins) {
      if (admin.id === auth.user.id) continue;
      db.prepare(
        `
        INSERT INTO notifications (
          id, user_id, type, title, message, link, is_read, created_at
        ) VALUES (?, ?, 'complaint', ?, ?, ?, 0, ?)
      `,
      ).run(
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

  const created = getComplaintsForStudent(auth.user.id).find(
    (item) => item.id === complaintId,
  );

  return NextResponse.json(
    {
      success: true,
      complaint: created,
      message: `Complaint ${complaintId} submitted successfully.`,
    },
    { status: 201 },
  );
}
