// A real in-memory SQLite database (Node's built-in node:sqlite) behind the
// subset of the expo-sqlite async API this app uses. Tests therefore execute
// the app's actual SQL. Wired in through __mocks__/expo-sqlite.ts.

import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';

type Param = SQLInputValue | boolean | undefined;

function flatten(params: unknown[]): SQLInputValue[] {
  const list = params.length === 1 && Array.isArray(params[0]) ? (params[0] as Param[]) : (params as Param[]);
  return list.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  });
}

/** node:sqlite rows have a null prototype; copy so toEqual works. */
const plain = <T>(row: unknown): T => ({ ...(row as object) }) as T;

export class TestDatabase {
  readonly raw: DatabaseSync;

  constructor(raw: DatabaseSync = new DatabaseSync(':memory:')) {
    this.raw = raw;
  }

  async execAsync(sql: string): Promise<void> {
    this.raw.exec(sql);
  }

  async runAsync(sql: string, ...params: unknown[]) {
    const r = this.raw.prepare(sql).run(...flatten(params));
    return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
  }

  async getFirstAsync<T>(sql: string, ...params: unknown[]): Promise<T | null> {
    const row = this.raw.prepare(sql).get(...flatten(params));
    return row === undefined ? null : plain<T>(row);
  }

  async getAllAsync<T>(sql: string, ...params: unknown[]): Promise<T[]> {
    return this.raw
      .prepare(sql)
      .all(...flatten(params))
      .map((r) => plain<T>(r));
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.raw.exec('BEGIN');
    try {
      await task();
      this.raw.exec('COMMIT');
    } catch (e) {
      this.raw.exec('ROLLBACK');
      throw e;
    }
  }

  async prepareAsync(sql: string) {
    const stmt: StatementSync = this.raw.prepare(sql);
    return {
      executeAsync: async (...params: unknown[]) => stmt.run(...flatten(params)),
      finalizeAsync: async () => {},
    };
  }

  async closeAsync(): Promise<void> {
    this.raw.close();
  }
}
