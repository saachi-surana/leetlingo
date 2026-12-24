import type { SQLiteDatabase } from 'expo-sqlite';

import { MIGRATIONS, migrate, SCHEMA_VERSION } from '@/db/migrations';
import { TestDatabase } from '@/test/sqlite';

const asDb = (db: TestDatabase) => db as unknown as SQLiteDatabase;
const version = async (db: TestDatabase) =>
  (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))!.user_version;

/** The schema exactly as commit af9c0fb created it, before numbered migrations. */
async function legacyV3(): Promise<TestDatabase> {
  const db = new TestDatabase();
  await db.execAsync(`
    CREATE TABLE Config (id INTEGER PRIMARY KEY CHECK (id = 1), leetcode_username TEXT, target_companies TEXT,
      weak_topics TEXT, motivation TEXT, interview_date TEXT, problems_per_day INTEGER, notif_time TEXT, timezone TEXT,
      push_token TEXT, onboarding_complete INTEGER NOT NULL DEFAULT 0);
    ALTER TABLE Config ADD COLUMN worker_url TEXT;
    ALTER TABLE Config ADD COLUMN skill_level TEXT;
    CREATE TABLE Attempt (id TEXT PRIMARY KEY NOT NULL, problem_slug TEXT NOT NULL, tags TEXT NOT NULL, difficulty TEXT NOT NULL,
      result TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'manual', time_spent_sec INTEGER NOT NULL, hints_used INTEGER NOT NULL,
      date TEXT NOT NULL, leetcode_submission_id TEXT);
    CREATE TABLE TopicWeakness (tag TEXT PRIMARY KEY NOT NULL, score REAL NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE ResurfaceQueue (problem_slug TEXT PRIMARY KEY NOT NULL, tags TEXT NOT NULL, difficulty TEXT NOT NULL,
      interval_stage INTEGER NOT NULL, due_date TEXT NOT NULL, clean_solves INTEGER NOT NULL DEFAULT 0, added_at TEXT NOT NULL);
    CREATE TABLE QuizAttempt (id TEXT PRIMARY KEY NOT NULL, topic TEXT NOT NULL, question_id TEXT NOT NULL,
      correct INTEGER NOT NULL, date TEXT NOT NULL);
    INSERT INTO Config (id, leetcode_username, onboarding_complete, worker_url) VALUES (1, 'someone', 1, 'https://w');
    INSERT INTO Attempt VALUES ('a1', 'two-sum', '["Array"]', 'Easy', 'solved', 'manual', 60, 0, '2026-01-01', NULL);
    INSERT INTO TopicWeakness VALUES ('Array', 0.4, 'x');
    INSERT INTO ResurfaceQueue VALUES ('two-sum', '[]', 'Easy', 1, '2026-01-05', 1, 'x');
    INSERT INTO QuizAttempt VALUES ('q1', 'Hash Table', 'hash-table-3', 1, '2026-01-02');
    PRAGMA user_version = 3;
  `);
  return db;
}

it('numbers migrations in order with no repeats', () => {
  const v = MIGRATIONS.map((m) => m.version);
  expect(v).toEqual([...new Set(v)].sort((a, b) => a - b));
});

it('builds the same schema from empty as from the legacy version', async () => {
  const shape = async (db: TestDatabase) => {
    const out: Record<string, string[]> = {};
    for (const { name } of await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"))
      out[name] = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${name})`)).map((c) => c.name).sort();
    return out;
  };
  const fresh = new TestDatabase();
  await migrate(asDb(fresh));
  const old = await legacyV3();
  await migrate(asDb(old));
  expect(await shape(old)).toEqual(await shape(fresh));
  expect(await version(fresh)).toBe(SCHEMA_VERSION);
});

it('keeps all data when upgrading from version 3', async () => {
  const db = await legacyV3();
  await migrate(asDb(db));
  expect(await db.getFirstAsync('SELECT leetcode_username, onboarding_complete, worker_url, streak_leetcode_only FROM Config')).toEqual({
    leetcode_username: 'someone',
    onboarding_complete: 1,
    worker_url: 'https://w',
    streak_leetcode_only: 0,
  });
  expect(await db.getAllAsync('SELECT id FROM Attempt')).toEqual([{ id: 'a1' }]);
  expect(await db.getAllAsync('SELECT tag, score FROM TopicWeakness')).toEqual([{ tag: 'Array', score: 0.4 }]);
  expect(await db.getAllAsync('SELECT problem_slug, clean_solves FROM ResurfaceQueue')).toEqual([{ problem_slug: 'two-sum', clean_solves: 1 }]);
  expect(await db.getAllAsync('SELECT exercise_id, lesson_id, skill, correct FROM ExerciseAttempt')).toEqual([
    { exercise_id: 'hash-table-3', lesson_id: 'dsa-hash-table', skill: 'Hash Table', correct: 1 },
  ]);
});

// Every released version, seeded with a row in every table it has.
describe.each(MIGRATIONS.slice(0, -1).map((m) => m.version))('from version %i', (from) => {
  it('upgrades to the latest and loses no rows', async () => {
    const db = new TestDatabase();
    await migrate(asDb(db), from);
    const tables = (await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")).map((t) => t.name);
    for (const t of tables) {
      const cols = await db.getAllAsync<{ name: string; type: string; notnull: number; dflt_value: string | null }>(`PRAGMA table_info(${t})`);
      const allowed: Record<string, string> = { result: 'solved', status: 'completed', source: 'manual' };
      const kindFor: Record<string, string> = { ReviewItem: 'exercise', DailyActivity: 'lesson' };
      const value = (c: { name: string; type: string }) =>
        c.name === 'kind' && kindFor[t] ? kindFor[t] : (allowed[c.name] ?? (c.type === 'TEXT' ? 'x' : 1));
      await db.runAsync(`INSERT INTO ${t} (${cols.map((c) => c.name).join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map(value));
    }
    await migrate(asDb(db));
    expect(await version(db)).toBe(SCHEMA_VERSION);
    for (const t of tables.filter((x) => x !== 'QuizAttempt')) {
      expect([t, (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`))!.n]).toEqual([t, 1]);
    }
  });
});

it('running again changes nothing, and a failure rolls back', async () => {
  const db = await legacyV3();
  await migrate(asDb(db));
  await migrate(asDb(db));
  expect(await version(db)).toBe(SCHEMA_VERSION);

  const broken = await legacyV3();
  await broken.execAsync('CREATE TABLE DrillResult (id TEXT)'); // makes migration 5 fail
  await expect(migrate(asDb(broken))).rejects.toThrow();
  expect(await version(broken)).toBe(4);
  expect(await broken.getAllAsync('SELECT id FROM QuizAttempt')).toHaveLength(1);
});

it('refuses data from a newer app', async () => {
  const db = new TestDatabase();
  await db.execAsync('PRAGMA user_version = 999');
  await expect(migrate(asDb(db))).rejects.toThrow(/newer version/);
});
