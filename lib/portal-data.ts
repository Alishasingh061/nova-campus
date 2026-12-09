import type { SessionUser } from "./auth";
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  DayOfWeek,
} from "./portal-schemas";
import { ensureSeeded } from "./seed";

export type SubjectAttendanceStat = {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  facultyName: string;
  classroom: string;
  credits: number;
  presentCount: number;
  absentCount: number;
  totalCount: number;
  percentage: number;
  isLowAttendance: boolean;
  classesNeededFor75: number;
};

export type MonthlyAttendanceRow = {
  month: string;
  presentCount: number;
  absentCount: number;
  totalCount: number;
  percentage: number;
};

export type AttendanceHistoryItem = {
  id: string;
  sessionId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  sessionDate: string;
  startTime: string;
  topic: string;
  status: "present" | "absent";
  remarks: string | null;
};

export type StudentAttendanceSummary = {
  subjects: SubjectAttendanceStat[];
  overall: {
    presentCount: number;
    absentCount: number;
    totalCount: number;
    percentage: number;
    isLowAttendance: boolean;
    classesNeededFor75: number;
  };
  monthlyReport: MonthlyAttendanceRow[];
  history: AttendanceHistoryItem[];
  lowestSubject: SubjectAttendanceStat | null;
};

export type TimetableSlot = {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  facultyId: string;
  facultyName: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  displayTime: string;
  classroom: string;
  section: string;
};

export type ComplaintSummary = {
  id: string;
  studentUserId: string;
  studentName: string;
  studentEmail: string;
  rollNumber: string | null;
  title: string;
  category: ComplaintCategory;
  description: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assignedDepartment: string | null;
  assignedAdminId: string | null;
  assignedAdminName: string | null;
  attachmentName: string | null;
  attachmentMime: string | null;
  hasAttachment: boolean;
  resolutionNotes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ComplaintUpdateItem = {
  id: string;
  complaintId: string;
  actorUserId: string;
  actorName: string;
  actorRole: string;
  status: ComplaintStatus;
  comment: string;
  isResolution: boolean;
  createdAt: string;
};

export type NotificationItem = {
  id: string;
  type: "complaint" | "attendance" | "schedule" | "system";
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
};

const DAY_ORDER: Record<string, number> = {
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

export function computeClassesNeededFor75(
  presentCount: number,
  totalCount: number,
): number {
  if (totalCount <= 0 || presentCount / totalCount >= 0.75) {
    return 0;
  }
  return Math.max(1, Math.ceil(3 * totalCount - 4 * presentCount));
}

export async function getStudentAttendanceSummary(
  studentUserId: string,
): Promise<StudentAttendanceSummary> {
  const db = await ensureSeeded();

  const subjectRowsPromise = db
    .prepare(
      `
      SELECT
        s.id AS subject_id,
        s.code AS subject_code,
        s.name AS subject_name,
        f.name AS faculty_name,
        s.classroom,
        s.credits,
        COALESCE(SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END), 0) AS present_count,
        COALESCE(SUM(CASE WHEN ar.status = 'absent' THEN 1 ELSE 0 END), 0) AS absent_count,
        COUNT(ar.id) AS total_count
      FROM subjects s
      JOIN faculty f ON f.id = s.faculty_id
      LEFT JOIN enrollments e ON e.subject_id = s.id AND e.student_user_id = ?
      LEFT JOIN attendance_sessions ats ON ats.subject_id = s.id
      LEFT JOIN attendance_records ar ON ar.session_id = ats.id AND ar.student_user_id = ?
      WHERE e.student_user_id IS NOT NULL OR ar.student_user_id IS NOT NULL
      GROUP BY s.id, f.name
      ORDER BY s.code ASC
    `,
    )
    .all(studentUserId, studentUserId);
  const monthlyRowsPromise = db
    .prepare(
      `
      SELECT
        substr(ats.session_date, 1, 7) AS month,
        SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) AS present_count,
        SUM(CASE WHEN ar.status = 'absent' THEN 1 ELSE 0 END) AS absent_count,
        COUNT(ar.id) AS total_count
      FROM attendance_records ar
      JOIN attendance_sessions ats ON ats.id = ar.session_id
      WHERE ar.student_user_id = ?
      GROUP BY substr(ats.session_date, 1, 7)
      ORDER BY month ASC
    `,
    )
    .all(studentUserId);
  const historyRowsPromise = db
    .prepare(
      `
      SELECT
        ar.id,
        ats.id AS session_id,
        s.id AS subject_id,
        s.code AS subject_code,
        s.name AS subject_name,
        ats.session_date,
        ats.start_time,
        ats.topic,
        ar.status,
        ar.remarks
      FROM attendance_records ar
      JOIN attendance_sessions ats ON ats.id = ar.session_id
      JOIN subjects s ON s.id = ats.subject_id
      WHERE ar.student_user_id = ?
      ORDER BY ats.session_date DESC, ats.start_time DESC
      LIMIT 150
    `,
    )
    .all(studentUserId);
  const [subjectRowsResult, monthlyRowsResult, historyRowsResult] =
    await Promise.all([
      subjectRowsPromise,
      monthlyRowsPromise,
      historyRowsPromise,
    ]);

  const subjectRows = subjectRowsResult as Array<{
    subject_id: string;
    subject_code: string;
    subject_name: string;
    faculty_name: string;
    classroom: string;
    credits: number;
    present_count: number;
    absent_count: number;
    total_count: number;
  }>;

  const subjects: SubjectAttendanceStat[] = subjectRows.map((row) => {
    const presentCount = Number(row.present_count);
    const absentCount = Number(row.absent_count);
    const totalCount = Number(row.total_count);
    const percentage =
      totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;
    return {
      subjectId: row.subject_id,
      subjectCode: row.subject_code,
      subjectName: row.subject_name,
      facultyName: row.faculty_name,
      classroom: row.classroom,
      credits: row.credits,
      presentCount,
      absentCount,
      totalCount,
      percentage,
      isLowAttendance: totalCount > 0 && percentage < 75,
      classesNeededFor75: computeClassesNeededFor75(presentCount, totalCount),
    };
  });

  const overallPresent = subjects.reduce((sum, s) => sum + s.presentCount, 0);
  const overallAbsent = subjects.reduce((sum, s) => sum + s.absentCount, 0);
  const overallTotal = subjects.reduce((sum, s) => sum + s.totalCount, 0);
  const overallPercentage =
    overallTotal > 0 ? Math.round((overallPresent / overallTotal) * 100) : 0;

  const monthlyRows = monthlyRowsResult as Array<{
    month: string;
    present_count: number;
    absent_count: number;
    total_count: number;
  }>;

  const monthlyReport: MonthlyAttendanceRow[] = monthlyRows.map((row) => {
    const presentCount = Number(row.present_count);
    const absentCount = Number(row.absent_count);
    const totalCount = Number(row.total_count);
    return {
      month: row.month,
      presentCount,
      absentCount,
      totalCount,
      percentage:
        totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0,
    };
  });

  const historyRows = historyRowsResult as Array<{
    id: string;
    session_id: string;
    subject_id: string;
    subject_code: string;
    subject_name: string;
    session_date: string;
    start_time: string;
    topic: string;
    status: "present" | "absent";
    remarks: string | null;
  }>;

  const history: AttendanceHistoryItem[] = historyRows.map((row) => ({
    id: row.id,
    sessionId: row.session_id,
    subjectId: row.subject_id,
    subjectCode: row.subject_code,
    subjectName: row.subject_name,
    sessionDate: row.session_date,
    startTime: row.start_time,
    topic: row.topic,
    status: row.status,
    remarks: row.remarks,
  }));

  const subjectsWithSessions = subjects.filter((s) => s.totalCount > 0);
  const lowestSubject =
    subjectsWithSessions.length > 0
      ? [...subjectsWithSessions].sort((a, b) => a.percentage - b.percentage)[0]
      : null;

  return {
    subjects,
    overall: {
      presentCount: overallPresent,
      absentCount: overallAbsent,
      totalCount: overallTotal,
      percentage: overallPercentage,
      isLowAttendance: overallTotal > 0 && overallPercentage < 75,
      classesNeededFor75: computeClassesNeededFor75(
        overallPresent,
        overallTotal,
      ),
    },
    monthlyReport,
    history,
    lowestSubject,
  };
}

export async function getSubjectsForUser(user: SessionUser) {
  const db = await ensureSeeded();

  const [rows, attendanceSummary, timetableSlots] = await Promise.all([
    db
      .prepare(
        `
        SELECT
          s.id,
          s.code,
          s.name,
          s.credits,
          s.department,
          s.classroom,
          s.description,
          f.id AS faculty_id,
          f.name AS faculty_name,
          f.email AS faculty_email,
          f.designation AS faculty_designation
        FROM subjects s
        JOIN faculty f ON f.id = s.faculty_id
        ORDER BY s.code ASC
      `,
      )
      .all(),
    user.role === "student"
      ? getStudentAttendanceSummary(user.id)
      : Promise.resolve(null),
    getTimetableSlots(),
  ]);

  const subjectRows = rows as Array<{
    id: string;
    code: string;
    name: string;
    credits: number;
    department: string;
    classroom: string;
    description: string;
    faculty_id: string;
    faculty_name: string;
    faculty_email: string;
    faculty_designation: string;
  }>;

  const statsBySubject = new Map(
    attendanceSummary?.subjects.map((item) => [item.subjectId, item]) ?? [],
  );

  return subjectRows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    credits: row.credits,
    department: row.department,
    classroom: row.classroom,
    description: row.description,
    faculty: {
      id: row.faculty_id,
      name: row.faculty_name,
      email: row.faculty_email,
      designation: row.faculty_designation,
    },
    schedule: timetableSlots.filter((slot) => slot.subjectId === row.id),
    attendance: statsBySubject.get(row.id) ?? null,
  }));
}

export async function getSubjectCount(): Promise<number> {
  const db = await ensureSeeded();
  const row = (await db.prepare("SELECT COUNT(*) AS count FROM subjects").get()) as {
    count: number;
  };
  return Number(row.count);
}

export async function getTimetableSlots(
  section?: string,
): Promise<TimetableSlot[]> {
  const db = await ensureSeeded();
  const rows = (await (
    section
      ? db
          .prepare(
            `
          SELECT
            t.id,
            t.subject_id,
            s.code AS subject_code,
            s.name AS subject_name,
            t.faculty_id,
            f.name AS faculty_name,
            t.day_of_week,
            t.start_time,
            t.end_time,
            t.display_time,
            t.classroom,
            t.section
          FROM timetable t
          JOIN subjects s ON s.id = t.subject_id
          JOIN faculty f ON f.id = t.faculty_id
          WHERE t.section = ?
        `,
          )
          .all(section)
      : db
          .prepare(
            `
          SELECT
            t.id,
            t.subject_id,
            s.code AS subject_code,
            s.name AS subject_name,
            t.faculty_id,
            f.name AS faculty_name,
            t.day_of_week,
            t.start_time,
            t.end_time,
            t.display_time,
            t.classroom,
            t.section
          FROM timetable t
          JOIN subjects s ON s.id = t.subject_id
          JOIN faculty f ON f.id = t.faculty_id
        `,
          )
          .all()
  )) as Array<{
    id: string;
    subject_id: string;
    subject_code: string;
    subject_name: string;
    faculty_id: string;
    faculty_name: string;
    day_of_week: DayOfWeek;
    start_time: string;
    end_time: string;
    display_time: string;
    classroom: string;
    section: string;
  }>;

  return rows
    .map((row) => ({
      id: row.id,
      subjectId: row.subject_id,
      subjectCode: row.subject_code,
      subjectName: row.subject_name,
      facultyId: row.faculty_id,
      facultyName: row.faculty_name,
      dayOfWeek: row.day_of_week,
      startTime: row.start_time,
      endTime: row.end_time,
      displayTime: row.display_time,
      classroom: row.classroom,
      section: row.section,
    }))
    .sort((a, b) => {
      const dayDiff =
        (DAY_ORDER[a.dayOfWeek] ?? 99) - (DAY_ORDER[b.dayOfWeek] ?? 99);
      if (dayDiff !== 0) return dayDiff;
      return a.startTime.localeCompare(b.startTime);
    });
}

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export function getScheduleHighlights(
  slots: TimetableSlot[],
  now = new Date(),
): {
  todayName: string;
  tomorrowName: string;
  todayClasses: TimetableSlot[];
  tomorrowClasses: TimetableSlot[];
  nextClass: TimetableSlot | null;
  upcomingClasses: TimetableSlot[];
} {
  const dayIndex = now.getDay();
  const todayName = WEEKDAY_NAMES[dayIndex];
  const tomorrowName = WEEKDAY_NAMES[(dayIndex + 1) % 7];
  const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes(),
  ).padStart(2, "0")}`;

  const todayClasses = slots.filter((slot) => slot.dayOfWeek === todayName);
  const tomorrowClasses = slots.filter(
    (slot) => slot.dayOfWeek === tomorrowName,
  );

  const remainingToday = todayClasses.filter(
    (slot) => slot.endTime > currentHHMM,
  );

  const upcomingOffsets: TimetableSlot[] = [...remainingToday];
  for (let offset = 1; offset <= 7 && upcomingOffsets.length < 4; offset++) {
    const dayName = WEEKDAY_NAMES[(dayIndex + offset) % 7];
    for (const slot of slots) {
      if (slot.dayOfWeek === dayName) {
        upcomingOffsets.push(slot);
        if (upcomingOffsets.length >= 4) break;
      }
    }
  }

  return {
    todayName,
    tomorrowName,
    todayClasses,
    tomorrowClasses,
    nextClass: upcomingOffsets[0] ?? null,
    upcomingClasses: upcomingOffsets,
  };
}

function mapComplaintRow(row: {
  id: string;
  student_user_id: string;
  student_name: string;
  student_email: string;
  roll_number: string | null;
  title: string;
  category: ComplaintCategory;
  description: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assigned_department: string | null;
  assigned_admin_id: string | null;
  assigned_admin_name: string | null;
  attachment_name: string | null;
  attachment_mime: string | null;
  attachment_path: string | null;
  resolution_notes: string | null;
  created_at: string;
  updated_at: string;
}): ComplaintSummary {
  return {
    id: row.id,
    studentUserId: row.student_user_id,
    studentName: row.student_name,
    studentEmail: row.student_email,
    rollNumber: row.roll_number,
    title: row.title,
    category: row.category,
    description: row.description,
    priority: row.priority,
    status: row.status,
    assignedDepartment: row.assigned_department,
    assignedAdminId: row.assigned_admin_id,
    assignedAdminName: row.assigned_admin_name,
    attachmentName: row.attachment_name,
    attachmentMime: row.attachment_mime,
    hasAttachment: Boolean(row.attachment_path),
    resolutionNotes: row.resolution_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const BASE_COMPLAINT_SELECT = `
  SELECT
    c.id,
    c.student_user_id,
    su.full_name AS student_name,
    su.email AS student_email,
    sp.roll_number,
    c.title,
    c.category,
    c.description,
    c.priority,
    c.status,
    c.assigned_department,
    c.assigned_admin_id,
    au.full_name AS assigned_admin_name,
    c.attachment_name,
    c.attachment_mime,
    c.attachment_path,
    c.resolution_notes,
    c.created_at,
    c.updated_at
  FROM complaints c
  JOIN users su ON su.id = c.student_user_id
  LEFT JOIN student_profiles sp ON sp.user_id = su.id
  LEFT JOIN users au ON au.id = c.assigned_admin_id
`;

export async function getComplaintsForStudent(
  studentUserId: string,
): Promise<ComplaintSummary[]> {
  const db = await ensureSeeded();
  const rows = (await db
    .prepare(
      `
      ${BASE_COMPLAINT_SELECT}
      WHERE c.student_user_id = ?
      ORDER BY c.created_at DESC
    `,
    )
    .all(studentUserId)) as Array<Parameters<typeof mapComplaintRow>[0]>;

  return rows.map(mapComplaintRow);
}

export async function getComplaintsForAdmin(filters?: {
  query?: string;
  status?: string;
  category?: string;
  priority?: string;
  date?: string;
}): Promise<ComplaintSummary[]> {
  const db = await ensureSeeded();
  const clauses: string[] = [];
  const params: string[] = [];

  if (filters?.query?.trim()) {
    const q = `%${filters.query.trim().toLowerCase()}%`;
    clauses.push(
      "(LOWER(c.id) LIKE ? OR LOWER(c.title) LIKE ? OR LOWER(su.full_name) LIKE ?)",
    );
    params.push(q, q, q);
  }
  if (filters?.status?.trim() && filters.status !== "ALL") {
    clauses.push("c.status = ?");
    params.push(filters.status.trim());
  }
  if (filters?.category?.trim() && filters.category !== "ALL") {
    clauses.push("c.category = ?");
    params.push(filters.category.trim());
  }
  if (filters?.priority?.trim() && filters.priority !== "ALL") {
    clauses.push("c.priority = ?");
    params.push(filters.priority.trim());
  }
  if (filters?.date?.trim()) {
    clauses.push("substr(c.created_at, 1, 10) = ?");
    params.push(filters.date.trim());
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = (await db
    .prepare(
      `
      ${BASE_COMPLAINT_SELECT}
      ${whereSql}
      ORDER BY c.updated_at DESC
    `,
    )
    .all(...params)) as Array<Parameters<typeof mapComplaintRow>[0]>;

  return rows.map(mapComplaintRow);
}

export async function getComplaintDetail(
  complaintId: string,
  viewer: SessionUser,
): Promise<{
  complaint: ComplaintSummary;
  updates: ComplaintUpdateItem[];
} | null> {
  const db = await ensureSeeded();
  const row = (await db
    .prepare(
      `
      ${BASE_COMPLAINT_SELECT}
      WHERE c.id = ?
      LIMIT 1
    `,
    )
    .get(complaintId)) as Parameters<typeof mapComplaintRow>[0] | undefined;

  if (!row) {
    return null;
  }

  if (viewer.role === "student" && row.student_user_id !== viewer.id) {
    return null;
  }

  const updateRows = (await db
    .prepare(
      `
      SELECT
        cu.id,
        cu.complaint_id,
        cu.actor_user_id,
        u.full_name AS actor_name,
        cu.actor_role,
        cu.status,
        cu.comment,
        cu.is_resolution,
        cu.created_at
      FROM complaint_updates cu
      JOIN users u ON u.id = cu.actor_user_id
      WHERE cu.complaint_id = ?
      ORDER BY cu.created_at ASC
    `,
    )
    .all(complaintId)) as Array<{
    id: string;
    complaint_id: string;
    actor_user_id: string;
    actor_name: string;
    actor_role: string;
    status: ComplaintStatus;
    comment: string;
    is_resolution: number;
    created_at: string;
  }>;

  return {
    complaint: mapComplaintRow(row),
    updates: updateRows.map((u) => ({
      id: u.id,
      complaintId: u.complaint_id,
      actorUserId: u.actor_user_id,
      actorName: u.actor_name,
      actorRole: u.actor_role,
      status: u.status,
      comment: u.comment,
      isResolution: u.is_resolution === 1,
      createdAt: u.created_at,
    })),
  };
}

export async function getNotificationsForUser(userId: string): Promise<{
  items: NotificationItem[];
  unreadCount: number;
}> {
  const db = await ensureSeeded();
  const rows = (await db
    .prepare(
      `
      SELECT id, type, title, message, link, is_read, created_at
      FROM notifications
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 50
    `,
    )
    .all(userId)) as Array<{
    id: string;
    type: NotificationItem["type"];
    title: string;
    message: string;
    link: string | null;
    is_read: number;
    created_at: string;
  }>;

  const items = rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    link: row.link,
    isRead: row.is_read === 1,
    createdAt: row.created_at,
  }));

  return {
    items,
    unreadCount: items.filter((item) => !item.isRead).length,
  };
}

export async function getPortalStats() {
  const db = await ensureSeeded();
  const [countsResult, studentsResult] = await Promise.all([
    db
      .prepare(
        `
        SELECT
          (SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'student') AS total_students,
          (SELECT COUNT(*) FROM users WHERE is_active = 1) AS active_users,
          (SELECT COUNT(*) FROM subjects) AS total_subjects,
          (SELECT COUNT(*) FROM complaints) AS total_complaints,
          (SELECT COUNT(*) FROM complaints WHERE status IN ('Submitted', 'Under Review', 'In Progress')) AS open_complaints,
          (SELECT COUNT(*) FROM complaints WHERE status = 'Resolved') AS resolved_complaints
      `,
      )
      .get(),
    db
      .prepare(
        `
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.is_demo,
        u.is_active,
        u.created_at,
        sp.roll_number,
        sp.program,
        sp.semester,
        sp.section
      FROM users u
      JOIN roles r ON r.id = u.role_id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      WHERE r.name = 'student'
      ORDER BY u.is_demo DESC, u.created_at ASC
    `,
      )
      .all(),
  ]);

  const counts = countsResult as {
    total_students: number;
    active_users: number;
    total_subjects: number;
    total_complaints: number;
    open_complaints: number;
    resolved_complaints: number;
  };

  const students = studentsResult as Array<{
    id: string;
    full_name: string;
    email: string;
    is_demo: number;
    is_active: number;
    created_at: string;
    roll_number: string | null;
    program: string | null;
    semester: number | null;
    section: string | null;
  }>;

  return {
    totalStudents: Number(counts.total_students),
    activeUsers: Number(counts.active_users),
    totalSubjects: Number(counts.total_subjects),
    totalComplaints: Number(counts.total_complaints),
    openComplaints: Number(counts.open_complaints),
    resolvedComplaints: Number(counts.resolved_complaints),
    students: students.map((s) => ({
      id: s.id,
      fullName: s.full_name,
      email: s.email,
      isDemo: s.is_demo === 1,
      isActive: s.is_active === 1,
      createdAt: s.created_at,
      rollNumber: s.roll_number,
      program: s.program,
      semester: s.semester,
      section: s.section,
    })),
  };
}
