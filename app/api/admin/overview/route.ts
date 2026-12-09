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

  const [stats, subjects, timetable, complaints] = await Promise.all([
    getPortalStats(),
    getSubjectsForUser(auth.user),
    getTimetableSlots(),
    auth.user.role === "admin"
      ? getComplaintsForAdmin()
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    stats,
    subjects,
    timetable,
    complaints,
  });
}
