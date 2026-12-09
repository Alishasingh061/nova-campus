import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { generateOpaqueToken, hashOpaqueToken } from "./password";
import type { RoleName, SupportedLanguage } from "./portal-schemas";
import { ensureSeeded } from "./seed";

export const SESSION_COOKIE_NAME = "nova_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: RoleName;
  isDemo: boolean;
  preferredLanguage: SupportedLanguage;
  voiceEnabled: boolean;
  profile: {
    rollNumber: string;
    program: string;
    semester: number;
    section: string;
    phone: string | null;
    advisorName: string | null;
    guardianName: string | null;
  } | null;
};

export function getSessionSecret(): string {
  const secret = process.env.NOVA_SESSION_SECRET?.trim();
  if (secret) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("NOVA_SESSION_SECRET is required in production.");
  }
  return "nova-local-dev-session-secret";
}

export async function createSessionForUser(userId: string): Promise<{
  token: string;
  expiresAt: string;
}> {
  const db = await ensureSeeded();
  const token = generateOpaqueToken();
  const tokenHash = hashOpaqueToken(token, getSessionSecret());
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SESSION_TTL_SECONDS * 1000,
  ).toISOString();

  await db.prepare(
    `
    INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `,
  ).run(randomUUID(), userId, tokenHash, expiresAt, now.toISOString());

  return { token, expiresAt };
}

export function attachSessionCookie(
  response: NextResponse,
  token: string,
): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function deleteSessionByToken(token: string): Promise<void> {
  const db = await ensureSeeded();
  const tokenHash = hashOpaqueToken(token, getSessionSecret());
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
}

export async function getUserBySessionToken(
  token: string,
): Promise<SessionUser | null> {
  if (!token) {
    return null;
  }

  const db = await ensureSeeded();
  const tokenHash = hashOpaqueToken(token, getSessionSecret());
  const nowIso = new Date().toISOString();

  const row = (await db
    .prepare(
      `
      SELECT
        u.id,
        u.email,
        u.full_name,
        r.name AS role,
        u.is_demo,
        u.preferred_language,
        u.voice_enabled,
        sp.roll_number,
        sp.program,
        sp.semester,
        sp.section,
        sp.phone,
        sp.advisor_name,
        sp.guardian_name
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      JOIN roles r ON r.id = u.role_id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      WHERE s.token_hash = ?
        AND s.expires_at > ?
        AND u.is_active = 1
      LIMIT 1
    `,
    )
    .get(tokenHash, nowIso)) as
    | {
        id: string;
        email: string;
        full_name: string;
        role: RoleName;
        is_demo: number;
        preferred_language: SupportedLanguage;
        voice_enabled: number;
        roll_number: string | null;
        program: string | null;
        semester: number | null;
        section: string | null;
        phone: string | null;
        advisor_name: string | null;
        guardian_name: string | null;
      }
    | undefined;

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    isDemo: row.is_demo === 1,
    preferredLanguage: row.preferred_language,
    voiceEnabled: row.voice_enabled === 1,
    profile: row.roll_number
      ? {
          rollNumber: row.roll_number,
          program: row.program ?? "B.Tech Computer Science & Engineering",
          semester: row.semester ?? 4,
          section: row.section ?? "CSE-A",
          phone: row.phone,
          advisorName: row.advisor_name,
          guardianName: row.guardian_name,
        }
      : null,
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  return getUserBySessionToken(token);
}

export async function requireApiUser(
  allowedRoles?: RoleName[],
): Promise<
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required. Please sign in.",
          },
        },
        { status: 401 },
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "You do not have permission to perform this action.",
          },
        },
        { status: 403 },
      ),
    };
  }

  return { ok: true, user };
}

export async function requirePageUser(
  nextPath: string,
  allowedRoles?: RoleName[],
): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    redirect("/dashboard");
  }
  return user;
}
