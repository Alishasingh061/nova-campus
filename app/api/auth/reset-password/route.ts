import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../../lib/api-helpers";
import { getSessionSecret } from "../../../../lib/auth";
import { withTransaction } from "../../../../lib/db";
import { hashOpaqueToken, hashPassword } from "../../../../lib/password";
import { resetPasswordSchema } from "../../../../lib/portal-schemas";
import { ensureSeeded } from "../../../../lib/seed";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const parsed = await parseValidatedJson(request, resetPasswordSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const db = await ensureSeeded();
  const tokenHash = hashOpaqueToken(parsed.data.token, getSessionSecret());
  const nowIso = new Date().toISOString();

  const tokenRow = (await db
    .prepare(
      `
      SELECT id, user_id
      FROM password_reset_tokens
      WHERE token_hash = ?
        AND used_at IS NULL
        AND expires_at > ?
      LIMIT 1
    `,
    )
    .get(tokenHash, nowIso)) as { id: string; user_id: string } | undefined;

  if (!tokenRow) {
    return jsonError(
      400,
      "INVALID_OR_EXPIRED_TOKEN",
      "This password reset link is invalid or has expired.",
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  await withTransaction(db, async (transaction) => {
    await transaction.prepare(
      `
      UPDATE users
      SET password_hash = ?, updated_at = ?
      WHERE id = ?
    `,
    ).run(passwordHash, nowIso, tokenRow.user_id);

    await transaction.prepare(
      `
      UPDATE password_reset_tokens
      SET used_at = ?
      WHERE id = ?
    `,
    ).run(nowIso, tokenRow.id);

    await transaction
      .prepare("DELETE FROM sessions WHERE user_id = ?")
      .run(tokenRow.user_id);
  });

  return NextResponse.json({
    success: true,
    message: "Your password has been reset. You can now sign in.",
  });
}
