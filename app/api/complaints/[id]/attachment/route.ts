import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { jsonError } from "../../../../../lib/api-helpers";
import { requireApiUser } from "../../../../../lib/auth";
import { getPrivateComplaintAttachment } from "../../../../../lib/complaint-attachments";
import { ensureSeeded } from "../../../../../lib/seed";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureSeeded();
  const row = (await db
    .prepare(
      `
      SELECT student_user_id, attachment_name, attachment_mime, attachment_path
      FROM complaints
      WHERE id = ?
      LIMIT 1
    `,
    )
    .get(id)) as
    | {
        student_user_id: string;
        attachment_name: string | null;
        attachment_mime: string | null;
        attachment_path: string | null;
      }
    | undefined;

  if (!row || !row.attachment_path || !row.attachment_mime) {
    return jsonError(404, "ATTACHMENT_NOT_FOUND", "Attachment not found.");
  }

  if (auth.user.role === "student" && row.student_user_id !== auth.user.id) {
    return jsonError(403, "FORBIDDEN", "Access denied.");
  }

  let body: BodyInit;
  let fallbackFileName = path.posix.basename(row.attachment_path);
  if (db.dialect === "postgres") {
    try {
      const attachment = await getPrivateComplaintAttachment(row.attachment_path);
      if (!attachment) {
        return jsonError(404, "ATTACHMENT_NOT_FOUND", "Attachment file missing.");
      }
      body = attachment;
    } catch (error) {
      console.error("Failed to load complaint attachment from private Blob storage.", error);
      return jsonError(
        502,
        "ATTACHMENT_STORAGE_FAILED",
        "Could not load the complaint attachment.",
      );
    }
  } else {
    const safeBase = path.basename(row.attachment_path);
    if (safeBase !== row.attachment_path) {
      return jsonError(404, "ATTACHMENT_NOT_FOUND", "Attachment file missing.");
    }
    fallbackFileName = safeBase;
    const fullPath = path.resolve(process.cwd(), "data", "uploads", safeBase);
    try {
      body = await readFile(fullPath);
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return jsonError(
          404,
          "ATTACHMENT_NOT_FOUND",
          "Attachment file missing.",
        );
      }
      console.error("Failed to load local complaint attachment.", error);
      return jsonError(
        500,
        "ATTACHMENT_READ_FAILED",
        "Could not load the complaint attachment.",
      );
    }
  }

  const fileName = path
    .basename(row.attachment_name || fallbackFileName)
    .replace(/[\r\n"]/g, "");
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": row.attachment_mime,
      "Content-Disposition": `inline; filename="${fileName}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
