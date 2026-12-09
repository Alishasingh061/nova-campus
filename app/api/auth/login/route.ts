import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../../lib/api-helpers";
import {
  attachSessionCookie,
  createSessionForUser,
  getUserBySessionToken,
} from "../../../../lib/auth";
import { verifyPassword } from "../../../../lib/password";
import { loginSchema } from "../../../../lib/portal-schemas";
import { ensureSeeded } from "../../../../lib/seed";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const parsed = await parseValidatedJson(request, loginSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { email, password } = parsed.data;
  const db = await ensureSeeded();

  const row = (await db
    .prepare(
      `
      SELECT id, password_hash, is_active
      FROM users
      WHERE email = ?
      LIMIT 1
    `,
    )
    .get(email)) as
    | { id: string; password_hash: string; is_active: number }
    | undefined;

  if (
    !row ||
    row.is_active !== 1 ||
    !(await verifyPassword(password, row.password_hash))
  ) {
    return jsonError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password.",
    );
  }

  const { token } = await createSessionForUser(row.id);
  const user = await getUserBySessionToken(token);
  const response = NextResponse.json({ user }, { status: 200 });
  attachSessionCookie(response, token);
  return response;
}
