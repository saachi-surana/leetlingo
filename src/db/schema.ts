import * as SQLite from 'expo-sqlite';

import { migrate } from '@/db/migrations';

const DB_NAME = 'leetlingo.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Open (once) and migrate the database. All callers share one connection. */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME).then(async (db) => {
      await db.execAsync('PRAGMA journal_mode = WAL;');
      await migrate(db);
      return db;
    });
    // Let the next call retry instead of failing until the app restarts.
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

/** Tests only: the next getDb opens a fresh database. */
export function resetDbForTests(): void {
  dbPromise = null;
}

// Overlapping transactions on the shared connection fail with "cannot start a
// transaction within a transaction". Queue them instead.
let transactionQueue: Promise<unknown> = Promise.resolve();

/**
 * Run `task` in a transaction, after any transaction already in progress. If the
 * app is closed half way, none of it happened. `task` must not call this again,
 * or it waits for itself.
 */
export function inTransaction(db: SQLite.SQLiteDatabase, task: () => Promise<void>): Promise<void> {
  const run = transactionQueue.then(() => db.withTransactionAsync(task));
  transactionQueue = run.catch(() => {});
  return run;
}

/** Several related writes, all or none. */
export async function together(task: () => Promise<void>): Promise<void> {
  await inTransaction(await getDb(), task);
}

/** Id for a local row. One device, so time plus a random suffix is enough. */
export function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
