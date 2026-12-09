import { NextResponse } from "next/server";
import { requireApiUser } from "../../../lib/auth";
import { getSubjectsForUser } from "../../../lib/portal-data";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const subjects = await getSubjectsForUser(auth.user);
  return NextResponse.json({ subjects });
}
