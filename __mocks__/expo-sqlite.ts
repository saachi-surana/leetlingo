// Jest picks this up automatically for `expo-sqlite`. Every openDatabaseAsync
// call returns a fresh in-memory database, unless a test queued one with
// __setNextDatabase (used by the migration tests to open an old schema).
import { TestDatabase } from '../src/test/sqlite';

let next: TestDatabase | null = null;

export function __setNextDatabase(db: TestDatabase): void {
  next = db;
}

export async function openDatabaseAsync(): Promise<TestDatabase> {
  const db = next ?? new TestDatabase();
  next = null;
  return db;
}
