export type SqlValue =
  | string
  | number
  | bigint
  | null
  | NodeJS.ArrayBufferView;

export interface DatabaseStatement {
  all(...params: SqlValue[]): Promise<unknown[]>;
  get(...params: SqlValue[]): Promise<unknown>;
  run(...params: SqlValue[]): Promise<{ changes: number }>;
}

export interface Database {
  readonly dialect: "sqlite" | "postgres";
  prepare(sql: string): DatabaseStatement;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (transaction: Database) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
