import { NextResponse } from "next/server";
import { getSessionUser } from "../../../../lib/auth";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user }, { status: 200 });
}
