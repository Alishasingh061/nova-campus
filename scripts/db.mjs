import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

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

const command = process.argv[2] ?? "seed";
const { getDb } = loadTsModule("lib/db.ts");
const { seedDatabase } = loadTsModule("lib/seed.ts");

const db = getDb();
if (command === "migrate") {
  console.log("Database migrations verified.");
} else if (command === "seed") {
  const result = seedDatabase(db);
  const counts = db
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
} else {
  console.error(`Unknown db command: ${command}`);
  process.exit(1);
}
