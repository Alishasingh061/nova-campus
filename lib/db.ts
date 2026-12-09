import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Pool, type PoolClient, type QueryResult } from "pg";
import type { Database, DatabaseStatement, SqlValue } from "./database";
import { runMigrations } from "./migrations";

const databaseDirectory = path.join(process.cwd(), "data");
let dbInstance: Database | undefined;
let cachedDatabaseKey: string | undefined;
let dbPromise: Promise<Database> | undefined;

export function resolveDatabasePath(): string {
  const configured =
    process.env.NOVA_DB_PATH?.trim() || "data/nova.db";
  const normalized = configured.replace(/\\/g, "/");
  const fileName = normalized.startsWith("data/")
    ? normalized.slice("data/".length)
    : normalized;

  if (
    path.isAbsolute(configured) ||
    !fileName ||
    fileName === "." ||
    fileName === ".." ||
    fileName.includes("/")
  ) {
    throw new Error(
      "NOVA_DB_PATH must be a SQLite filename inside the project's data directory.",
    );
  }

  return path.join(databaseDirectory, fileName);
}

export async function getDb(): Promise<Database> {
  const pooledUrl = process.env.DATABASE_URL_POOLED?.trim();
  if (pooledUrl) {
    const databaseKey = `postgres:${pooledUrl}`;
    if (dbPromise && cachedDatabaseKey === databaseKey) {
      return dbPromise;
    }
    if (dbInstance) void dbInstance.close();
    dbInstance = undefined;
    cachedDatabaseKey = databaseKey;
    dbPromise = Promise.resolve(createPostgresDatabase(pooledUrl));
    return dbPromise;
  }

  if (process.env.VERCEL === "1" && process.env.NODE_ENV === "production") {
    throw new Error(
      "DATABASE_URL_POOLED is required for NOVA's production database on Vercel.",
    );
  }

  const targetPath = resolveDatabasePath();
  const databaseKey = `sqlite:${targetPath}`;
  if (dbPromise && cachedDatabaseKey === databaseKey) {
    return dbPromise;
  }

  if (dbInstance) {
    void dbInstance.close();
  }

  cachedDatabaseKey = databaseKey;
  mkdirSync(databaseDirectory, { recursive: true });
  dbPromise = (async () => {
    const raw = new DatabaseSync(targetPath);
    raw.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
    `);
    const db = createSQLiteDatabase(raw);
    await runMigrations(db);
    dbInstance = db;
    return db;
  })();
  return dbPromise;
}

export function createPostgresDatabase(connectionString: string): Database {
  const pool = new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
  });
  return createPostgresAdapter(pool, pool);
}

export async function withTransaction<T>(
  db: Database,
  fn: (transaction: Database) => Promise<T>,
): Promise<T> {
  return db.transaction(fn);
}

function createSQLiteDatabase(raw: DatabaseSync): Database {
  let lockTail = Promise.resolve();

  const withLock = async <T>(fn: () => Promise<T>): Promise<T> => {
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = lockTail;
    lockTail = previous.then(() => current);
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  };

  const createAdapter = (inTransaction: boolean): Database => ({
    dialect: "sqlite",
    prepare(sql: string): DatabaseStatement {
      const statement = raw.prepare(sql);
      const execute = <T>(fn: () => T): Promise<T> =>
        inTransaction
          ? Promise.resolve(fn())
          : withLock(async () => fn());
      return {
        all: (...params: SqlValue[]) =>
          execute(() => statement.all(...params) as unknown[]),
        get: (...params: SqlValue[]) =>
          execute(() => statement.get(...params)),
        run: (...params: SqlValue[]) =>
          execute(() => ({
            changes: Number(statement.run(...params).changes),
          })),
      };
    },
    exec: async (sql: string) => {
      if (inTransaction) {
        raw.exec(sql);
      } else {
        await withLock(async () => raw.exec(sql));
      }
    },
    transaction: async <T>(
      fn: (transaction: Database) => Promise<T>,
    ): Promise<T> => {
      if (inTransaction) {
        throw new Error("Nested database transactions are not supported.");
      }
      return withLock(async () => {
        raw.exec("BEGIN IMMEDIATE");
        try {
          const result = await fn(createAdapter(true));
          raw.exec("COMMIT");
          return result;
        } catch (error) {
          try {
            raw.exec("ROLLBACK");
          } catch (rollbackError) {
            console.error("Failed to roll back the SQLite transaction.", rollbackError);
          }
          throw error;
        }
      });
    },
    close: async () => {
      if (inTransaction) {
        throw new Error("Cannot close a database inside a transaction.");
      }
      await withLock(async () => raw.close());
    },
  });

  return createAdapter(false);
}

type PgQueryRunner = Pick<Pool, "query"> | Pick<PoolClient, "query">;

export function normalizePostgresSql(sql: string): string {
  const isIgnoreInsert = /^\s*INSERT OR IGNORE INTO/i.test(sql);
  let normalized = sql
    .trim()
    .replace(/;\s*$/, "")
    .replace(/^\s*INSERT OR IGNORE INTO/i, "INSERT INTO");
  let parameterIndex = 0;
  normalized = normalized.replace(/\?/g, () => `$${++parameterIndex}`);
  return isIgnoreInsert
    ? `${normalized} ON CONFLICT DO NOTHING`
    : normalized;
}

function createPostgresAdapter(
  runner: PgQueryRunner,
  pool: Pool,
  inTransaction = false,
): Database {
  return {
    dialect: "postgres",
    prepare(sql: string): DatabaseStatement {
      const normalizedSql = normalizePostgresSql(sql);
      const query = async (
        params: SqlValue[],
      ): Promise<QueryResult<Record<string, unknown>>> =>
        runner.query(normalizedSql, params);
      return {
        all: async (...params) => (await query(params)).rows,
        get: async (...params) => (await query(params)).rows[0],
        run: async (...params) => ({
          changes: (await query(params)).rowCount ?? 0,
        }),
      };
    },
    exec: async (sql: string) => {
      await runner.query(sql);
    },
    transaction: async <T>(
      fn: (transaction: Database) => Promise<T>,
    ): Promise<T> => {
      if (inTransaction) {
        throw new Error("Nested database transactions are not supported.");
      }
      const client = await pool.connect();
      let transactionStarted = false;
      try {
        await client.query("BEGIN");
        transactionStarted = true;
        const result = await fn(createPostgresAdapter(client, pool, true));
        await client.query("COMMIT");
        transactionStarted = false;
        return result;
      } catch (error) {
        if (transactionStarted) {
          try {
            await client.query("ROLLBACK");
          } catch (rollbackError) {
            console.error("Failed to roll back the PostgreSQL transaction.", rollbackError);
          }
        }
        throw error;
      } finally {
        client.release();
      }
    },
    close: async () => {
      if (!inTransaction) {
        await pool.end();
      }
    },
  }
}
