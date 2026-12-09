import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, parseValidatedJson } from "../../../../lib/api-helpers";
import {
  attachSessionCookie,
  createSessionForUser,
  getUserBySessionToken,
} from "../../../../lib/auth";
import { withTransaction } from "../../../../lib/db";
import { hashPassword } from "../../../../lib/password";
import { registerSchema } from "../../../../lib/portal-schemas";
import { enrollStudentInCoreSubjects, ensureSeeded } from "../../../../lib/seed";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const parsed = await parseValidatedJson(request, registerSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { fullName, email, password, program, semester, section, phone } =
    parsed.data;
  const db = await ensureSeeded();

  const existing = (await db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(email)) as { id: string } | undefined;
  if (existing) {
    return jsonError(
      409,
      "EMAIL_IN_USE",
      "An account with this email already exists.",
    );
  }

  const studentRole = (await db
    .prepare("SELECT id FROM roles WHERE name = 'student'")
    .get()) as { id: number } | undefined;
  if (!studentRole) {
    return jsonError(500, "ROLE_MISSING", "Student role is not configured.");
  }

  const passwordHash = await hashPassword(password);
  const userId = `user-${randomUUID()}`;
  const now = new Date().toISOString();

  try {
    await withTransaction(db, async (transaction) => {
      await transaction.prepare(
        `
        INSERT INTO users (
          id, email, password_hash, full_name, role_id,
          is_active, is_demo, preferred_language, voice_enabled,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 1, 0, 'en-IN', 1, ?, ?)
      `,
      ).run(
        userId,
        email,
        passwordHash,
        fullName,
        studentRole.id,
        now,
        now,
      );

      const studentCountRow = (await transaction
        .prepare("SELECT COUNT(*) as count FROM student_profiles")
        .get()) as { count: number };
      const rollSeq = String(Number(studentCountRow.count) + 43).padStart(3, "0");
      const rollNumber = `NOVA-2026-CS-${rollSeq}`;

      await transaction.prepare(
        `
        INSERT INTO student_profiles (
          user_id, roll_number, program, semester, section,
          phone, advisor_name, guardian_name, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
      `,
      ).run(
        userId,
        rollNumber,
        program,
        semester,
        section,
        phone?.trim() || null,
        "Prof. Rohan Verma",
        now,
      );

      await enrollStudentInCoreSubjects(transaction, userId);

      await transaction.prepare(
        `
        INSERT INTO notifications (
          id, user_id, type, title, message, link, is_read, created_at
        ) VALUES (?, ?, 'system', ?, ?, '/dashboard', 0, ?)
      `,
      ).run(
        `notif-${randomUUID()}`,
        userId,
        "Welcome to NOVA Campus Portal",
        `Your student account (${rollNumber}) has been enrolled in all 5 Semester ${semester} subjects.`,
        now,
      );
    });
  } catch (error) {
    console.error("Student registration failed.", error);
    return jsonError(
      500,
      "REGISTRATION_FAILED",
      "Could not complete registration. Please try again.",
    );
  }

  const { token } = await createSessionForUser(userId);
  const user = await getUserBySessionToken(token);
  const response = NextResponse.json({ user }, { status: 201 });
  attachSessionCookie(response, token);
  return response;
}
