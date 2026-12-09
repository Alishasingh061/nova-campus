import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../lib/api-helpers";
import { getSessionUser, requireApiUser } from "../../../lib/auth";
import { withTransaction } from "../../../lib/db";
import { profileUpdateSchema } from "../../../lib/portal-schemas";
import { ensureSeeded } from "../../../lib/seed";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  return NextResponse.json({ user: auth.user });
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedJson(request, profileUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const db = await ensureSeeded();
  const now = new Date().toISOString();

  try {
    await withTransaction(db, async (transaction) => {
      await transaction.prepare(
        "UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?",
      ).run(parsed.data.fullName, now, auth.user.id);

      if (auth.user.profile) {
        await transaction.prepare(
          `
          UPDATE student_profiles
          SET phone = ?, guardian_name = ?, updated_at = ?
          WHERE user_id = ?
        `,
        ).run(
          parsed.data.phone ?? null,
          parsed.data.guardianName ?? null,
          now,
          auth.user.id,
        );
      }
    });
  } catch (error) {
    console.error("Failed to update user profile.", error);
    return jsonError(500, "PROFILE_UPDATE_FAILED", "Could not save profile.");
  }

  const updated = await getSessionUser();
  return NextResponse.json({ user: updated });
}
