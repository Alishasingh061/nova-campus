import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../lib/auth";
import {
  getComplaintsForAdmin,
  getPortalStats,
  getSubjectsForUser,
  getTimetableSlots,
} from "../../../../lib/portal-data";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const auth = await requireApiUser(["admin", "faculty"]);
  if (!auth.ok) return auth.response;

  const stats = await getPortalStats();
  const subjects = await getSubjectsForUser(auth.user);
  const timetable = await getTimetableSlots();
  const complaints =
    auth.user.role === "admin" ? await getComplaintsForAdmin() : [];

  return NextResponse.json({
    stats,
    subjects,
    timetable,
    complaints,
  });
}
