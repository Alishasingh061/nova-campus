import type { Database } from "./database";
import { getDb, withTransaction } from "./db";
import { hashPassword } from "./password";

type SeedUserConfig = {
  demoName: string;
  demoEmail: string;
  demoPassword: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
  facultyName: string;
  facultyEmail: string;
  facultyPassword: string;
};

function readSeedConfig(overrides?: Partial<SeedUserConfig>): SeedUserConfig {
  const demoPassword =
    overrides?.demoPassword ?? process.env.DEMO_STUDENT_PASSWORD?.trim();
  const adminPassword =
    overrides?.adminPassword ?? process.env.ADMIN_PASSWORD?.trim();
  const facultyPassword =
    overrides?.facultyPassword ?? process.env.FACULTY_PASSWORD?.trim();

  if (!demoPassword || !adminPassword || !facultyPassword) {
    throw new Error(
      "Missing DEMO_STUDENT_PASSWORD, ADMIN_PASSWORD, or FACULTY_PASSWORD environment variables for database seeding.",
    );
  }

  return {
    demoName:
      overrides?.demoName ??
      (process.env.DEMO_STUDENT_NAME?.trim() || "Aarav Sharma"),
    demoEmail: (
      overrides?.demoEmail ??
      (process.env.DEMO_STUDENT_EMAIL?.trim() || "aarav.sharma@nova.edu")
    ).toLowerCase(),
    demoPassword,
    adminName:
      overrides?.adminName ??
      (process.env.ADMIN_NAME?.trim() || "Dr. Meera Nair"),
    adminEmail: (
      overrides?.adminEmail ??
      (process.env.ADMIN_EMAIL?.trim() || "admin@nova.edu")
    ).toLowerCase(),
    adminPassword,
    facultyName:
      overrides?.facultyName ??
      (process.env.FACULTY_NAME?.trim() || "Prof. Rohan Verma"),
    facultyEmail: (
      overrides?.facultyEmail ??
      (process.env.FACULTY_EMAIL?.trim() || "rohan.verma@nova.edu")
    ).toLowerCase(),
    facultyPassword,
  };
}

const SUBJECTS_SEED = [
  {
    id: "sub-fswd",
    code: "CS401",
    name: "Full Stack Web Development",
    credits: 4,
    department: "Computer Science",
    facultyId: "fac-rohan",
    classroom: "Lab B-302",
    description:
      "Modern full-stack web architecture, TypeScript, React, REST APIs, and relational persistence.",
    presentCount: 18,
    totalCount: 20,
    dates: [
      "2026-10-02",
      "2026-10-06",
      "2026-10-09",
      "2026-10-13",
      "2026-10-16",
      "2026-10-20",
      "2026-10-23",
      "2026-10-27",
      "2026-10-30",
      "2026-11-03",
      "2026-11-06",
      "2026-11-10",
      "2026-11-13",
      "2026-11-17",
      "2026-11-20",
      "2026-11-24",
      "2026-11-27",
      "2026-12-01",
      "2026-12-04",
      "2026-12-08",
    ],
    absentIndices: new Set([3, 14]),
    topics: [
      "HTTP & REST Fundamentals",
      "TypeScript Type Systems",
      "React Component Architecture",
      "State & Accessibility Patterns",
      "Next.js App Router",
      "Server Components & Streaming",
      "Route Handlers & Validation",
      "SQL Schema Design",
      "Session & Cookie Authentication",
      "Role-Based Access Control",
      "Form Validation with Zod",
      "Error Handling & Timeouts",
      "API Security & CSRF Mitigation",
      "Performance & Caching",
      "Web Speech API Integration",
      "Testing Strategies",
      "Structured Logging",
      "Deployment & Environment Config",
      "End-to-End Integration Lab",
      "Full Stack Review Session",
    ],
  },
  {
    id: "sub-java",
    code: "CS402",
    name: "Java Programming",
    credits: 4,
    department: "Computer Science",
    facultyId: "fac-rohan",
    classroom: "Room A-104",
    description:
      "Object-oriented design, collections, concurrency, exception handling, and JVM fundamentals.",
    presentCount: 16,
    totalCount: 20,
    dates: [
      "2026-10-05",
      "2026-10-07",
      "2026-10-12",
      "2026-10-14",
      "2026-10-19",
      "2026-10-21",
      "2026-10-26",
      "2026-10-28",
      "2026-11-02",
      "2026-11-04",
      "2026-11-09",
      "2026-11-11",
      "2026-11-16",
      "2026-11-18",
      "2026-11-23",
      "2026-11-25",
      "2026-11-30",
      "2026-12-02",
      "2026-12-07",
      "2026-12-09",
    ],
    absentIndices: new Set([2, 7, 13, 17]),
    topics: [
      "JVM & Bytecode Architecture",
      "Classes, Objects & Encapsulation",
      "Inheritance & Polymorphism",
      "Interfaces & Abstract Classes",
      "Packages & Access Control",
      "Exception Handling Patterns",
      "Generics & Type Bounds",
      "Collections Framework: Lists & Sets",
      "Maps, Hashing & Comparators",
      "Streams & Lambda Expressions",
      "File I/O & Serialization",
      "Multithreading Basics",
      "Synchronization & Locks",
      "ExecutorService & Futures",
      "JDBC & Prepared Statements",
      "Unit Testing with JUnit",
      "Design Patterns in Java",
      "Memory Model & Garbage Collection",
      "Socket Networking",
      "Capstone Problem Solving",
    ],
  },
  {
    id: "sub-dbms",
    code: "CS403",
    name: "Database Management Systems (DBMS)",
    credits: 4,
    department: "Computer Science",
    facultyId: "fac-kavita",
    classroom: "Room B-204",
    description:
      "Relational algebra, SQL querying, normalization, indexing, transactions, and recovery.",
    presentCount: 17,
    totalCount: 20,
    dates: [
      "2026-10-01",
      "2026-10-06",
      "2026-10-08",
      "2026-10-13",
      "2026-10-15",
      "2026-10-20",
      "2026-10-22",
      "2026-10-27",
      "2026-10-29",
      "2026-11-03",
      "2026-11-05",
      "2026-11-10",
      "2026-11-12",
      "2026-11-17",
      "2026-11-19",
      "2026-11-24",
      "2026-11-26",
      "2026-12-01",
      "2026-12-03",
      "2026-12-08",
    ],
    absentIndices: new Set([4, 11, 16]),
    topics: [
      "Database System Architecture",
      "ER & Enhanced ER Modeling",
      "Relational Model & Integrity Constraints",
      "Relational Algebra Operations",
      "SQL DDL & Joins",
      "Subqueries & Aggregations",
      "Views & Triggers",
      "Functional Dependencies",
      "1NF, 2NF & 3NF Normalization",
      "BCNF & Lossless Decomposition",
      "File Organization & B+ Trees",
      "Hash Indexing & Query Plans",
      "Query Optimization Fundamentals",
      "ACID Transaction Properties",
      "Serializability & Conflict Graphs",
      "Two-Phase Locking (2PL)",
      "Deadlock Detection & Prevention",
      "MVCC & Isolation Levels",
      "Write-Ahead Logging & Recovery",
      "Case Study: Academic Portal Schema",
    ],
  },
  {
    id: "sub-os",
    code: "CS404",
    name: "Operating Systems",
    credits: 4,
    department: "Computer Science",
    facultyId: "fac-arjun",
    classroom: "Room A-208",
    description:
      "Processes, CPU scheduling, synchronization, deadlocks, virtual memory, and file systems.",
    presentCount: 15,
    totalCount: 20,
    dates: [
      "2026-10-02",
      "2026-10-07",
      "2026-10-09",
      "2026-10-14",
      "2026-10-16",
      "2026-10-21",
      "2026-10-23",
      "2026-10-28",
      "2026-10-30",
      "2026-11-04",
      "2026-11-06",
      "2026-11-11",
      "2026-11-13",
      "2026-11-18",
      "2026-11-20",
      "2026-11-25",
      "2026-11-27",
      "2026-12-02",
      "2026-12-04",
      "2026-12-09",
    ],
    absentIndices: new Set([1, 5, 9, 14, 18]),
    topics: [
      "OS Kernel Structures & System Calls",
      "Process States & PCB",
      "Inter-Process Communication",
      "Threads & POSIX Pthreads",
      "CPU Scheduling: FCFS & SJF",
      "Round Robin & Priority Scheduling",
      "Critical Section Problem",
      "Mutexes & Semaphores",
      "Classical Synchronization Problems",
      "Deadlock Characterization",
      "Banker's Algorithm",
      "Contiguous Memory Allocation",
      "Paging & TLB Hardware",
      "Segmentation & Hybrid Paging",
      "Demand Paging & Page Faults",
      "Page Replacement: LRU & Clock",
      "Thrashing & Working Sets",
      "File System Implementation",
      "Disk Scheduling & SSDs",
      "Linux Process & Memory Lab",
    ],
  },
  {
    id: "sub-math2",
    code: "MA202",
    name: "Mathematics-II",
    credits: 4,
    department: "Mathematics",
    facultyId: "fac-sunita",
    classroom: "Room C-101",
    description:
      "Linear algebra, eigenvalues, differential equations, Laplace transforms, and probability.",
    presentCount: 14,
    totalCount: 20,
    dates: [
      "2026-10-01",
      "2026-10-05",
      "2026-10-08",
      "2026-10-12",
      "2026-10-15",
      "2026-10-19",
      "2026-10-22",
      "2026-10-26",
      "2026-10-29",
      "2026-11-02",
      "2026-11-05",
      "2026-11-09",
      "2026-11-12",
      "2026-11-16",
      "2026-11-19",
      "2026-11-23",
      "2026-11-26",
      "2026-11-30",
      "2026-12-03",
      "2026-12-07",
    ],
    absentIndices: new Set([0, 3, 6, 10, 14, 17]),
    topics: [
      "Vector Spaces & Subspaces",
      "Linear Independence & Basis",
      "Rank & Nullity Theorem",
      "Systems of Linear Equations",
      "Eigenvalues & Eigenvectors",
      "Diagonalization & Cayley-Hamilton",
      "Inner Product Spaces",
      "First-Order Differential Equations",
      "Exact & Linear ODEs",
      "Higher-Order Constant-Coeff ODEs",
      "Cauchy-Euler Equations",
      "Laplace Transform Definitions",
      "Inverse Laplace Transforms",
      "Convolution Theorem",
      "Solving ODEs via Laplace",
      "Random Variables & Distributions",
      "Expectation & Variance",
      "Normal & Poisson Distributions",
      "Covariance & Correlation",
      "Applied Engineering Tutorial",
    ],
  },
] as const;

const TIMETABLE_SEED = [
  {
    id: "tt-mon-1",
    subjectId: "sub-java",
    facultyId: "fac-rohan",
    dayOfWeek: "Monday",
    startTime: "09:00",
    endTime: "10:00",
    displayTime: "9:00–10:00 AM",
    classroom: "Room A-104",
  },
  {
    id: "tt-mon-2",
    subjectId: "sub-math2",
    facultyId: "fac-sunita",
    dayOfWeek: "Monday",
    startTime: "10:00",
    endTime: "11:00",
    displayTime: "10:00–11:00 AM",
    classroom: "Room C-101",
  },
  {
    id: "tt-tue-1",
    subjectId: "sub-dbms",
    facultyId: "fac-kavita",
    dayOfWeek: "Tuesday",
    startTime: "09:00",
    endTime: "10:00",
    displayTime: "9:00–10:00 AM",
    classroom: "Room B-204",
  },
  {
    id: "tt-tue-2",
    subjectId: "sub-fswd",
    facultyId: "fac-rohan",
    dayOfWeek: "Tuesday",
    startTime: "11:00",
    endTime: "12:00",
    displayTime: "11:00 AM–12:00 PM",
    classroom: "Lab B-302",
  },
  {
    id: "tt-wed-1",
    subjectId: "sub-os",
    facultyId: "fac-arjun",
    dayOfWeek: "Wednesday",
    startTime: "10:00",
    endTime: "11:00",
    displayTime: "10:00–11:00 AM",
    classroom: "Room A-208",
  },
  {
    id: "tt-wed-2",
    subjectId: "sub-java",
    facultyId: "fac-rohan",
    dayOfWeek: "Wednesday",
    startTime: "12:00",
    endTime: "13:00",
    displayTime: "12:00–1:00 PM",
    classroom: "Room A-104",
  },
  {
    id: "tt-thu-1",
    subjectId: "sub-math2",
    facultyId: "fac-sunita",
    dayOfWeek: "Thursday",
    startTime: "09:00",
    endTime: "10:00",
    displayTime: "9:00–10:00 AM",
    classroom: "Room C-101",
  },
  {
    id: "tt-thu-2",
    subjectId: "sub-dbms",
    facultyId: "fac-kavita",
    dayOfWeek: "Thursday",
    startTime: "10:00",
    endTime: "11:00",
    displayTime: "10:00–11:00 AM",
    classroom: "Room B-204",
  },
  {
    id: "tt-fri-1",
    subjectId: "sub-fswd",
    facultyId: "fac-rohan",
    dayOfWeek: "Friday",
    startTime: "09:00",
    endTime: "10:00",
    displayTime: "9:00–10:00 AM",
    classroom: "Lab B-302",
  },
  {
    id: "tt-fri-2",
    subjectId: "sub-os",
    facultyId: "fac-arjun",
    dayOfWeek: "Friday",
    startTime: "11:00",
    endTime: "12:00",
    displayTime: "11:00 AM–12:00 PM",
    classroom: "Room A-208",
  },
] as const;

export async function enrollStudentInCoreSubjects(
  db: Database,
  studentUserId: string,
): Promise<void> {
  const now = new Date().toISOString();
  const subjects = (await db
    .prepare("SELECT id FROM subjects")
    .all()) as Array<{ id: string }>;

  const insertEnrollment = db.prepare(`
    INSERT OR IGNORE INTO enrollments (id, student_user_id, subject_id, enrolled_at)
    VALUES (?, ?, ?, ?)
  `);

  for (const subject of subjects) {
    await insertEnrollment.run(
      `enr-${studentUserId}-${subject.id}`,
      studentUserId,
      subject.id,
      now,
    );
  }
}

export async function seedDatabase(
  database: Database | undefined = undefined,
  overrides?: Partial<SeedUserConfig>,
): Promise<{
  demoStudentId: string;
  adminUserId: string;
  facultyUserId: string;
}> {
  const config = readSeedConfig(overrides);
  const now = new Date().toISOString();
  const db = database ?? (await getDb());
  const [demoPasswordHash, adminPasswordHash, facultyPasswordHash] =
    await Promise.all([
      hashPassword(config.demoPassword),
      hashPassword(config.adminPassword),
      hashPassword(config.facultyPassword),
    ]);

  return withTransaction(db, async (db) => {
    const insertRole = db.prepare(`
      INSERT OR IGNORE INTO roles (name, description) VALUES (?, ?)
    `);
    await insertRole.run("student", "Enrolled student with portal and voice access");
    await insertRole.run("faculty", "Course instructor authorized to mark attendance");
    await insertRole.run(
      "admin",
      "Portal administrator authorized to manage timetables, attendance, and complaints",
    );

    const roleRows = (await db
      .prepare("SELECT id, name FROM roles")
      .all()) as Array<{ id: number; name: string }>;
    const roleMap = new Map(roleRows.map((row) => [row.name, row.id]));

    const upsertUser = async (params: {
      id: string;
      email: string;
      passwordHash: string;
      fullName: string;
      roleName: "student" | "faculty" | "admin";
      isDemo: number;
    }): Promise<string> => {
      const existing = (await db
        .prepare("SELECT id FROM users WHERE email = ?")
        .get(params.email)) as { id: string } | undefined;

      if (existing) {
        return existing.id;
      }

      const roleId = roleMap.get(params.roleName);
      if (!roleId) {
        throw new Error(`Role ${params.roleName} not found.`);
      }

      await db.prepare(
        `
        INSERT INTO users (
          id, email, password_hash, full_name, role_id,
          is_active, is_demo, preferred_language, voice_enabled,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 1, ?, 'en-IN', 1, ?, ?)
        ON CONFLICT (email) DO NOTHING
      `,
      ).run(
        params.id,
        params.email,
        params.passwordHash,
        params.fullName,
        roleId,
        params.isDemo,
        now,
        now,
      );
      const inserted = (await db
        .prepare("SELECT id FROM users WHERE email = ?")
        .get(params.email)) as { id: string } | undefined;
      if (!inserted) {
        throw new Error(`Could not create or load user ${params.email}.`);
      }
      return inserted.id;
    };

    const demoStudentId = await upsertUser({
      id: "user-demo-student",
      email: config.demoEmail,
      passwordHash: demoPasswordHash,
      fullName: config.demoName,
      roleName: "student",
      isDemo: 1,
    });

    const adminUserId = await upsertUser({
      id: "user-admin",
      email: config.adminEmail,
      passwordHash: adminPasswordHash,
      fullName: config.adminName,
      roleName: "admin",
      isDemo: 0,
    });

    const facultyUserId = await upsertUser({
      id: "user-faculty-rohan",
      email: config.facultyEmail,
      passwordHash: facultyPasswordHash,
      fullName: config.facultyName,
      roleName: "faculty",
      isDemo: 0,
    });

    await db.prepare(
      `
      INSERT OR IGNORE INTO student_profiles (
        user_id, roll_number, program, semester, section,
        phone, advisor_name, guardian_name, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    ).run(
      demoStudentId,
      "NOVA-2026-CS-042",
      "B.Tech Computer Science & Engineering",
      4,
      "CSE-A",
      "+91 98765 43210",
      config.facultyName,
      "Rajesh Sharma",
      now,
    );

    const insertFaculty = db.prepare(`
      INSERT OR IGNORE INTO faculty (id, user_id, name, email, department, designation)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    await insertFaculty.run(
      "fac-rohan",
      facultyUserId,
      config.facultyName,
      config.facultyEmail,
      "Computer Science",
      "Associate Professor",
    );
    await insertFaculty.run(
      "fac-kavita",
      null,
      "Dr. Kavita Iyer",
      "kavita.iyer@nova.edu",
      "Computer Science",
      "Professor",
    );
    await insertFaculty.run(
      "fac-arjun",
      null,
      "Prof. Arjun Deshmukh",
      "arjun.deshmukh@nova.edu",
      "Computer Science",
      "Assistant Professor",
    );
    await insertFaculty.run(
      "fac-sunita",
      null,
      "Dr. Sunita Kulkarni",
      "sunita.kulkarni@nova.edu",
      "Mathematics",
      "Professor",
    );

    const insertSubject = db.prepare(`
      INSERT OR IGNORE INTO subjects (
        id, code, name, credits, department, faculty_id, classroom, description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const subject of SUBJECTS_SEED) {
      await insertSubject.run(
        subject.id,
        subject.code,
        subject.name,
        subject.credits,
        subject.department,
        subject.facultyId,
        subject.classroom,
        subject.description,
      );
    }

    await enrollStudentInCoreSubjects(db, demoStudentId);

    const insertTimetable = db.prepare(`
      INSERT OR IGNORE INTO timetable (
        id, subject_id, faculty_id, day_of_week, start_time, end_time,
        display_time, classroom, section, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'CSE-A', ?)
    `);
    for (const slot of TIMETABLE_SEED) {
      await insertTimetable.run(
        slot.id,
        slot.subjectId,
        slot.facultyId,
        slot.dayOfWeek,
        slot.startTime,
        slot.endTime,
        slot.displayTime,
        slot.classroom,
        now,
      );
    }

    const insertSession = db.prepare(`
      INSERT OR IGNORE INTO attendance_sessions (
        id, subject_id, faculty_id, session_date, start_time, topic, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertRecord = db.prepare(`
      INSERT OR IGNORE INTO attendance_records (
        id, session_id, student_user_id, status, remarks, marked_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const subject of SUBJECTS_SEED) {
      for (let i = 0; i < subject.dates.length; i++) {
        const sessionDate = subject.dates[i];
        const sessionId = `sess-${subject.id}-${i + 1}`;
        const status = subject.absentIndices.has(i) ? "absent" : "present";
        const startTime = i % 2 === 0 ? "09:00" : "11:00";

        await insertSession.run(
          sessionId,
          subject.id,
          subject.facultyId,
          sessionDate,
          startTime,
          subject.topics[i] ?? `${subject.name} Lecture ${i + 1}`,
          facultyUserId,
          `${sessionDate}T10:00:00.000Z`,
        );

        await insertRecord.run(
          `rec-${demoStudentId}-${sessionId}`,
          sessionId,
          demoStudentId,
          status,
          status === "absent" ? "Marked absent during lecture roll call" : null,
          facultyUserId,
          `${sessionDate}T10:05:00.000Z`,
        );
      }
    }

    const existingDemoComplaints = (await db
      .prepare("SELECT COUNT(*) as count FROM complaints WHERE student_user_id = ?")
      .get(demoStudentId)) as { count: number };

    if (Number(existingDemoComplaints.count) === 0) {
      await db.prepare(
        `
        INSERT INTO complaints (
          id, student_user_id, title, category, description, priority,
          status, assigned_department, assigned_admin_id,
          attachment_name, attachment_mime, attachment_path,
          resolution_notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?)
        ON CONFLICT DO NOTHING
      `,
      ).run(
        "CMP-2026-0001",
        demoStudentId,
        "Mathematics-II attendance discrepancy for Nov 19 lecture",
        "Attendance Issues",
        "I attended the Nov 19 Mathematics-II tutorial on Solving ODEs via Laplace, but the register shows absent. Requesting verification with the sign-in sheet.",
        "High",
        "Under Review",
        "Department of Mathematics",
        adminUserId,
        null,
        "2026-11-20T09:15:00.000Z",
        "2026-11-21T11:30:00.000Z",
      );

      await db.prepare(
        `
        INSERT INTO complaint_updates (
          id, complaint_id, actor_user_id, actor_role, status, comment, is_resolution, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT DO NOTHING
      `,
      ).run(
        "upd-cmp-1-1",
        "CMP-2026-0001",
        demoStudentId,
        "student",
        "Submitted",
        "Complaint submitted by student for Mathematics-II attendance verification.",
        0,
        "2026-11-20T09:15:00.000Z",
      );

      await db.prepare(
        `
        INSERT INTO complaint_updates (
          id, complaint_id, actor_user_id, actor_role, status, comment, is_resolution, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT DO NOTHING
      `,
      ).run(
        "upd-cmp-1-2",
        "CMP-2026-0001",
        adminUserId,
        "admin",
        "Under Review",
        "Assigned to Department of Mathematics. Waiting for Dr. Sunita Kulkarni to cross-check the tutorial attendance sheet.",
        0,
        "2026-11-21T11:30:00.000Z",
      );

      await db.prepare(
        `
        INSERT INTO complaints (
          id, student_user_id, title, category, description, priority,
          status, assigned_department, assigned_admin_id,
          attachment_name, attachment_mime, attachment_path,
          resolution_notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?)
        ON CONFLICT DO NOTHING
      `,
      ).run(
        "CMP-2026-0002",
        demoStudentId,
        "Lab B-302 workstation setup for Full Stack Web Development",
        "Technical Issues",
        "Workstations 14 and 15 in Lab B-302 had an outdated Node.js runtime during Tuesday lab exercises.",
        "Medium",
        "Resolved",
        "IT & Lab Support",
        adminUserId,
        "IT Lab Support updated Node.js runtime and verified Git/npm tooling on workstations 12 through 18.",
        "2026-11-12T13:10:00.000Z",
        "2026-11-14T16:40:00.000Z",
      );

      const cmp2Updates = [
        {
          id: "upd-cmp-2-1",
          actor: demoStudentId,
          role: "student",
          status: "Submitted",
          comment: "Complaint submitted regarding Lab B-302 workstations.",
          isResolution: 0,
          createdAt: "2026-11-12T13:10:00.000Z",
        },
        {
          id: "upd-cmp-2-2",
          actor: adminUserId,
          role: "admin",
          status: "Under Review",
          comment: "Routed to IT & Lab Support team for Lab B-302 inspection.",
          isResolution: 0,
          createdAt: "2026-11-13T09:00:00.000Z",
        },
        {
          id: "upd-cmp-2-3",
          actor: adminUserId,
          role: "admin",
          status: "In Progress",
          comment: "Lab technician is updating Node.js and clearing npm caches on row 2 systems.",
          isResolution: 0,
          createdAt: "2026-11-14T10:20:00.000Z",
        },
        {
          id: "upd-cmp-2-4",
          actor: adminUserId,
          role: "admin",
          status: "Resolved",
          comment: "IT Lab Support updated Node.js runtime and verified Git/npm tooling on workstations 12 through 18.",
          isResolution: 1,
          createdAt: "2026-11-14T16:40:00.000Z",
        },
      ];

      for (const update of cmp2Updates) {
        await db.prepare(
          `
          INSERT INTO complaint_updates (
            id, complaint_id, actor_user_id, actor_role, status, comment, is_resolution, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT DO NOTHING
        `,
        ).run(
          update.id,
          "CMP-2026-0002",
          update.actor,
          update.role,
          update.status,
          update.comment,
          update.isResolution,
          update.createdAt,
        );
      }
    }

    const insertNotif = db.prepare(`
      INSERT OR IGNORE INTO notifications (
        id, user_id, type, title, message, link, is_read, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `);
    await insertNotif.run(
      "notif-demo-low-math2",
      demoStudentId,
      "attendance",
      "Low Attendance Warning: Mathematics-II",
      "Your Mathematics-II attendance is 70% (14/20). Attend 4 consecutive classes to reach the 75% threshold.",
      "/attendance",
      "2026-12-07T11:15:00.000Z",
    );
    await insertNotif.run(
      "notif-demo-cmp-1",
      demoStudentId,
      "complaint",
      "Complaint CMP-2026-0001 Under Review",
      "Your complaint regarding Mathematics-II attendance discrepancy is currently Under Review by Department of Mathematics.",
      "/complaints/CMP-2026-0001",
      "2026-11-21T11:30:00.000Z",
    );
    await insertNotif.run(
      "notif-demo-schedule",
      demoStudentId,
      "schedule",
      "Weekly Class Schedule Active",
      "Semester 4 CSE-A timetable is live across all 5 enrolled subjects. Ask NOVA or open Schedule to view today's classes.",
      "/schedule",
      "2026-12-01T08:00:00.000Z",
    );

    return { demoStudentId, adminUserId, facultyUserId };
  });
}

let autoSeeded = false;
let autoSeedPromise: Promise<void> | undefined;

export async function ensureSeeded(): Promise<Database> {
  const db = await getDb();
  if (!autoSeeded) {
    if (!autoSeedPromise) {
      autoSeedPromise = (async () => {
        const row = (await db
          .prepare("SELECT COUNT(*) as count FROM roles")
          .get()) as { count: number };
        if (Number(row.count) === 0) {
          await seedDatabase(db);
        }
        autoSeeded = true;
      })().catch((error: unknown) => {
        autoSeedPromise = undefined;
        throw error;
      });
    }
    await autoSeedPromise;
  }
  return db;
}
