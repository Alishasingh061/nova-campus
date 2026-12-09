import { NextResponse } from "next/server";
import { z } from "zod";
import { parseValidatedJson } from "../../../lib/api-helpers";
import { requireApiUser } from "../../../lib/auth";
import { getNotificationsForUser } from "../../../lib/portal-data";
import { ensureSeeded } from "../../../lib/seed";

export const runtime = "nodejs";

const markNotificationSchema = z
  .object({
    notificationId: z.string().trim().min(1).optional(),
    markAll: z.boolean().optional(),
  })
  .strict();

export async function GET(): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  return NextResponse.json(await getNotificationsForUser(auth.user.id));
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedJson(request, markNotificationSchema);
  if (!parsed.ok) return parsed.response;

  const db = await ensureSeeded();
  if (parsed.data.markAll) {
    await db.prepare(
      "UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0",
    ).run(auth.user.id);
  } else if (parsed.data.notificationId) {
    await db.prepare(
      "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
    ).run(parsed.data.notificationId, auth.user.id);
  }

  return NextResponse.json(await getNotificationsForUser(auth.user.id));
}
