import { NextResponse } from "next/server";
import { parseValidatedJson } from "../../../lib/api-helpers";
import { getSessionUser, requireApiUser } from "../../../lib/auth";
import { settingsUpdateSchema } from "../../../lib/portal-schemas";
import { ensureSeeded } from "../../../lib/seed";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    preferredLanguage: auth.user.preferredLanguage,
    voiceEnabled: auth.user.voiceEnabled,
  });
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedJson(request, settingsUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const db = await ensureSeeded();
  await db.prepare(
    `
    UPDATE users
    SET preferred_language = ?, voice_enabled = ?, updated_at = ?
    WHERE id = ?
  `,
  ).run(
    parsed.data.preferredLanguage,
    parsed.data.voiceEnabled ? 1 : 0,
    new Date().toISOString(),
    auth.user.id,
  );

  const updated = await getSessionUser();
  return NextResponse.json({
    preferredLanguage: updated?.preferredLanguage ?? parsed.data.preferredLanguage,
    voiceEnabled: updated?.voiceEnabled ?? parsed.data.voiceEnabled,
  });
}
