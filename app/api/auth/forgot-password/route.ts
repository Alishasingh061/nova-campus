import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { parseValidatedJson } from "../../../../lib/api-helpers";
import { getSessionSecret } from "../../../../lib/auth";
import { generateOpaqueToken, hashOpaqueToken } from "../../../../lib/password";
import { forgotPasswordSchema } from "../../../../lib/portal-schemas";
import { ensureSeeded } from "../../../../lib/seed";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const parsed = await parseValidatedJson(request, forgotPasswordSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const db = await ensureSeeded();
  const user = (await db
    .prepare("SELECT id FROM users WHERE email = ? AND is_active = 1 LIMIT 1")
    .get(parsed.data.email)) as { id: string } | undefined;

  let resetPreviewUrl: string | undefined;

  if (user) {
    const rawToken = generateOpaqueToken();
    const tokenHash = hashOpaqueToken(rawToken, getSessionSecret());
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();

    await db.prepare(
      `
      UPDATE password_reset_tokens
      SET used_at = ?
      WHERE user_id = ? AND used_at IS NULL
    `,
    ).run(now.toISOString(), user.id);

    await db.prepare(
      `
      INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, used_at, created_at)
      VALUES (?, ?, ?, ?, NULL, ?)
    `,
    ).run(randomUUID(), user.id, tokenHash, expiresAt, now.toISOString());

    if (process.env.NODE_ENV !== "production") {
      resetPreviewUrl = `/reset-password?token=${encodeURIComponent(rawToken)}`;
    }
  }

  return NextResponse.json({
    success: true,
    message:
      "If an active account matches that email, a password reset link is ready for 30 minutes.",
    ...(resetPreviewUrl ? { resetPreviewUrl } : {}),
  });
}
