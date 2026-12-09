import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { jsonError } from "../../../../../lib/api-helpers";
import { requireApiUser } from "../../../../../lib/auth";
import { ensureSeeded } from "../../../../../lib/seed";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = ensureSeeded();
  const row = db
    .prepare(
      `
      SELECT student_user_id, attachment_name, attachment_mime, attachment_path
      FROM complaints
      WHERE id = ?
      LIMIT 1
    `,
    )
    .get(id) as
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

  const safeBase = path.basename(row.attachment_path);
  const fullPath = path.resolve(process.cwd(), "data", "uploads", safeBase);
  if (!existsSync(fullPath)) {
    return jsonError(404, "ATTACHMENT_NOT_FOUND", "Attachment file missing.");
  }

  const fileBytes = readFileSync(fullPath);
  return new NextResponse(fileBytes, {
    status: 200,
    headers: {
      "Content-Type": row.attachment_mime,
      "Content-Disposition": `inline; filename="${(row.attachment_name || safeBase).replace(/"/g, "")}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
