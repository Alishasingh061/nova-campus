import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
import { put } from "@vercel/blob";

const require = createRequire(import.meta.url);

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));

const cache = new Map();
function loadTsModule(tsPath) {
  const absPath = path.resolve(tsPath);
  if (cache.has(absPath)) {
    return cache.get(absPath);
  }
  const source = readFileSync(absPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: absPath,
  });

  const mod = { exports: {} };
  cache.set(absPath, mod.exports);

  const localRequire = (specifier) => {
    if (specifier.startsWith(".")) {
      const resolved = path.resolve(path.dirname(absPath), `${specifier}.ts`);
      if (existsSync(resolved)) {
        return loadTsModule(resolved);
      }
    }
    return require(specifier);
  };

  const fn = new Function(
    "exports",
    "require",
    "module",
    "__filename",
    "__dirname",
    outputText,
  );
  fn(mod.exports, localRequire, mod, absPath, path.dirname(absPath));
  cache.set(absPath, mod.exports);
  return mod.exports;
}

const commands = [
  "roles",
  "users",
  "sessions",
  "password_reset_tokens",
  "student_profiles",
  "faculty",
  "subjects",
  "enrollments",
  "timetable",
  "attendance_sessions",
  "attendance_records",
  "complaints",
  "complaint_updates",
  "notifications",
];
const command = process.argv[2] ?? "seed";
const { createPostgresDatabase, getDb, resolveDatabasePath } =
  loadTsModule("lib/db.ts");
const { seedDatabase } = loadTsModule("lib/seed.ts");
const { runMigrations } = loadTsModule("lib/migrations.ts");

async function printSeedSummary(db, result) {
  const counts = await db
    .prepare(
      `
      SELECT
        (SELECT COUNT(*) FROM users) AS total_users,
        (SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'student') AS total_students,
        (SELECT COUNT(*) FROM subjects) AS total_subjects,
        (SELECT COUNT(*) FROM timetable) AS total_timetable_slots,
        (SELECT COUNT(*) FROM attendance_records) AS total_attendance_records,
        (SELECT COUNT(*) FROM complaints) AS total_complaints
    `,
    )
    .get();
  console.log("Database seeded idempotently:", { ...result, ...counts });
}

async function migratePostgres() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is required for PostgreSQL migrations. Use the direct URL from Prisma Postgres.",
    );
  }

  const db = createPostgresDatabase(connectionString);
  try {
    const applied = await runMigrations(db);
    console.log("PostgreSQL migrations verified.", { applied });
  } finally {
    await db.close();
  }
}

async function seedPostgres() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is required for PostgreSQL seeding. Use the direct URL from Prisma Postgres.",
    );
  }

  const db = createPostgresDatabase(connectionString);
  try {
    await runMigrations(db);
    const result = await seedDatabase(db);
    await printSeedSummary(db, result);
  } finally {
    await db.close();
  }
}

async function importSqliteToPostgres() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is required for importing into PostgreSQL. Use the direct URL from Prisma Postgres.",
    );
  }

  const sqlitePath = resolveDatabasePath();
  if (!existsSync(sqlitePath)) {
    throw new Error(`Local SQLite database was not found at ${sqlitePath}.`);
  }

  const source = new DatabaseSync(sqlitePath, { readOnly: true });
  const target = createPostgresDatabase(connectionString);
  try {
    await runMigrations(target);
    const rowsByTable = new Map();
    for (const table of commands) {
      const rows = source
        .prepare(`SELECT * FROM "${table}" ORDER BY rowid`)
        .all();
      rowsByTable.set(table, rows);
    }

    const sourceFingerprint = createHash("sha256")
      .update(JSON.stringify([...rowsByTable]))
      .digest("hex");
    await target.exec(`
      CREATE TABLE IF NOT EXISTS nova_sqlite_imports (
        source_fingerprint TEXT PRIMARY KEY,
        imported_at TEXT NOT NULL,
        row_counts JSONB NOT NULL
      );
    `);
    const existingImport = await target
      .prepare("SELECT source_fingerprint FROM nova_sqlite_imports LIMIT 1")
      .get();
    if (existingImport) {
      if (existingImport.source_fingerprint === sourceFingerprint) {
        console.log("This SQLite database has already been imported.");
        return;
      }
      throw new Error(
        "A different SQLite database has already been imported. No data was changed.",
      );
    }

    for (const table of commands) {
      const existing = (await target
        .prepare(`SELECT COUNT(*) AS count FROM "${table}"`)
        .get());
      if (Number(existing.count) !== 0) {
        throw new Error(
          `PostgreSQL table "${table}" is not empty. Import was stopped without changing application data.`,
        );
      }
    }

    const complaintRows = rowsByTable.get("complaints");
    for (const complaint of complaintRows) {
      if (!complaint.attachment_path) continue;
      const localFileName = path.basename(complaint.attachment_path);
      if (localFileName !== complaint.attachment_path) {
        throw new Error(
          `Complaint ${complaint.id} has an unsafe local attachment path.`,
        );
      }
      const localFilePath = path.resolve(
        process.cwd(),
        "data",
        "uploads",
        localFileName,
      );
      const bytes = await readFile(localFilePath);
      const blob = await put(
        `complaints/${complaint.id}/${localFileName}`,
        bytes,
        {
          access: "private",
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: complaint.attachment_mime ?? "application/octet-stream",
        },
      );
      complaint.attachment_path = blob.pathname;
    }

    const rowCounts = Object.fromEntries(
      [...rowsByTable].map(([table, rows]) => [table, rows.length]),
    );
    await target.transaction(async (transaction) => {
      for (const table of commands) {
        const rows = rowsByTable.get(table);
        for (const row of rows) {
          const columns = Object.keys(row);
          const placeholders = columns.map((_, index) => `$${index + 1}`);
          const quotedColumns = columns.map((column) => `"${column}"`);
          await transaction
            .prepare(
              `INSERT INTO "${table}" (${quotedColumns.join(", ")}) VALUES (${placeholders.join(", ")})`,
            )
            .run(...Object.values(row));
        }
      }
      await transaction.exec(`
        SELECT setval(
          pg_get_serial_sequence('roles', 'id'),
          COALESCE(MAX(id), 1),
          COUNT(*) > 0
        )
        FROM roles;
      `);
      await transaction
        .prepare(
          "INSERT INTO nova_sqlite_imports (source_fingerprint, imported_at, row_counts) VALUES (?, ?, ?)",
        )
        .run(sourceFingerprint, new Date().toISOString(), JSON.stringify(rowCounts));
    });

    console.log("SQLite data imported into PostgreSQL.", { rowCounts });
    console.log("The local SQLite database and uploads were left unchanged.");
  } finally {
    try {
      source.close();
    } finally {
      await target.close();
    }
  }
}

async function main() {
  if (command === "migrate-postgres") {
    await migratePostgres();
    return;
  }
  if (command === "seed-postgres") {
    await seedPostgres();
    return;
  }
  if (command === "import-postgres") {
    await importSqliteToPostgres();
    return;
  }

  const db = await getDb();
  if (command === "migrate") {
    const applied = await runMigrations(db);
    console.log("Database migrations verified.", { applied });
  } else if (command === "seed") {
    const result = await seedDatabase(db);
    await printSeedSummary(db, result);
  } else {
    throw new Error(`Unknown db command: ${command}`);
  }
}

main().catch((error) => {
  console.error("Database command failed.", error);
  process.exitCode = 1;
});
