import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getDb,
  normalizePostgresSql,
  resolveDatabasePath,
} from "../lib/db";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("local database configuration", () => {
  it("resolves the configured filename inside the project data directory", () => {
    vi.stubEnv("NOVA_DB_PATH", "data/custom.db");

    expect(resolveDatabasePath()).toBe(
      path.join(process.cwd(), "data", "custom.db"),
    );
  });

  it("rejects database paths outside the project data directory", () => {
    vi.stubEnv("NOVA_DB_PATH", "../../outside.db");

    expect(() => resolveDatabasePath()).toThrow(
      "NOVA_DB_PATH must be a SQLite filename inside the project's data directory.",
    );
  });

  it("translates SQLite placeholders and ignore inserts for PostgreSQL", () => {
    expect(
      normalizePostgresSql(
        "INSERT OR IGNORE INTO roles (name, description) VALUES (?, ?)",
      ),
    ).toBe(
      "INSERT INTO roles (name, description) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    );
    expect(
      normalizePostgresSql("UPDATE users SET full_name = ? WHERE id = ?"),
    ).toBe("UPDATE users SET full_name = $1 WHERE id = $2");
  });

  it("requires a persistent database in Vercel production", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL_POOLED", "");

    await expect(getDb()).rejects.toThrow(
      "DATABASE_URL_POOLED is required for NOVA's production database on Vercel.",
    );
  });
});
