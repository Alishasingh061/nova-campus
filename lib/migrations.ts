import type { Database } from "./database";

type Migration = {
  version: number;
  name: string;
  sql: string;
};

export const migrations: Migration[] = [
  {
    version: 1,
    name: "initial_portal_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS roles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE CHECK(name IN ('student', 'faculty', 'admin')),
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role_id INTEGER NOT NULL REFERENCES roles(id),
        is_active INTEGER NOT NULL DEFAULT 1,
        is_demo INTEGER NOT NULL DEFAULT 0,
        preferred_language TEXT NOT NULL DEFAULT 'en-IN' CHECK(preferred_language IN ('en-IN', 'en-US', 'hi-IN')),
        voice_enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        used_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS student_profiles (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        roll_number TEXT NOT NULL UNIQUE,
        program TEXT NOT NULL,
        semester INTEGER NOT NULL,
        section TEXT NOT NULL,
        phone TEXT,
        advisor_name TEXT,
        guardian_name TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS faculty (
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        department TEXT NOT NULL,
        designation TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subjects (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL UNIQUE,
        credits INTEGER NOT NULL,
        department TEXT NOT NULL,
        faculty_id TEXT NOT NULL REFERENCES faculty(id),
        classroom TEXT NOT NULL,
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS enrollments (
        id TEXT PRIMARY KEY,
        student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        enrolled_at TEXT NOT NULL,
        UNIQUE(student_user_id, subject_id)
      );

      CREATE TABLE IF NOT EXISTS timetable (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        faculty_id TEXT NOT NULL REFERENCES faculty(id),
        day_of_week TEXT NOT NULL CHECK(day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        display_time TEXT NOT NULL,
        classroom TEXT NOT NULL,
        section TEXT NOT NULL DEFAULT 'CSE-A',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS attendance_sessions (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        faculty_id TEXT NOT NULL REFERENCES faculty(id),
        session_date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        topic TEXT NOT NULL,
        created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL,
        UNIQUE(subject_id, session_date, start_time)
      );

      CREATE TABLE IF NOT EXISTS attendance_records (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
        student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status TEXT NOT NULL CHECK(status IN ('present', 'absent')),
        remarks TEXT,
        marked_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(session_id, student_user_id)
      );

      CREATE TABLE IF NOT EXISTS complaints (
        id TEXT PRIMARY KEY,
        student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        category TEXT NOT NULL CHECK(category IN (
          'Academic Issues',
          'Attendance Issues',
          'Timetable Issues',
          'Faculty Issues',
          'Infrastructure Issues',
          'Technical Issues',
          'Examination Issues',
          'Other'
        )),
        description TEXT NOT NULL,
        priority TEXT NOT NULL CHECK(priority IN ('Low', 'Medium', 'High', 'Urgent')),
        status TEXT NOT NULL CHECK(status IN ('Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected')),
        assigned_department TEXT,
        assigned_admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        attachment_name TEXT,
        attachment_mime TEXT,
        attachment_path TEXT,
        resolution_notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS complaint_updates (
        id TEXT PRIMARY KEY,
        complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
        actor_user_id TEXT NOT NULL REFERENCES users(id),
        actor_role TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected')),
        comment TEXT NOT NULL,
        is_resolution INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL CHECK(type IN ('complaint', 'attendance', 'schedule', 'system')),
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        link TEXT,
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
      CREATE INDEX IF NOT EXISTS idx_timetable_day ON timetable(day_of_week, start_time);
      CREATE INDEX IF NOT EXISTS idx_attendance_sessions_subject ON attendance_sessions(subject_id, session_date);
      CREATE INDEX IF NOT EXISTS idx_attendance_records_student ON attendance_records(student_user_id);
      CREATE INDEX IF NOT EXISTS idx_complaints_student ON complaints(student_user_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status, priority);
      CREATE INDEX IF NOT EXISTS idx_complaint_updates_complaint ON complaint_updates(complaint_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at);
    `,
  },
];

export async function runMigrations(db: Database): Promise<number[]> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = (await db
    .prepare("SELECT version FROM schema_migrations")
    .all()) as Array<{ version: number }>;
  const appliedVersions = new Set(appliedRows.map((row) => row.version));

  const newlyApplied: number[] = [];

  for (const migration of migrations) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }

    const migrationSql =
      db.dialect === "postgres"
        ? migration.sql.replace(
            /INTEGER PRIMARY KEY AUTOINCREMENT/g,
            "SERIAL PRIMARY KEY",
          )
        : migration.sql;
    await db.transaction(async (transaction) => {
      await transaction.exec(migrationSql);
      await transaction
        .prepare(
          "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
        )
        .run(migration.version, migration.name, new Date().toISOString());
    });
    newlyApplied.push(migration.version);
  }

  return newlyApplied;
}
