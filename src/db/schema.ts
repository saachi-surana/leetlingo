import * as SQLite from 'expo-sqlite';

const DB_NAME = 'leetlingo.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Open (once) and migrate the local database. Callers share a single
 * connection via the cached promise so migrations only run one time.
 */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME).then(async (db) => {
      await migrate(db);
      return db;
    });
  }
  return dbPromise;
}

// expo-sqlite shares one connection, so two overlapping transactions fail with
// "cannot start a transaction within a transaction". Queue them instead.
let transactionQueue: Promise<unknown> = Promise.resolve();

/** Run `task` in a transaction, after any transaction already in progress. */
export function inTransaction(db: SQLite.SQLiteDatabase, task: () => Promise<void>): Promise<void> {
  const run = transactionQueue.then(() => db.withTransactionAsync(task));
  transactionQueue = run.catch(() => {});
  return run;
}

// Bump on any breaking change to the Attempt / TopicWeakness / ResurfaceQueue
// shape. On a mismatch those tables are dropped and recreated (pre-launch dev
// data — no data-preserving migration). Config is left intact across versions.
const SCHEMA_VERSION = 3;

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');

  // SPEC section 4 — Config is a single-row table. The CHECK pins every write
  // to id = 1 so there is exactly one config row per install. Config survives
  // schema bumps, so it is created independently of the version gate.
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS Config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      leetcode_username TEXT,
      target_companies TEXT,
      weak_topics TEXT,
      motivation TEXT,
      interview_date TEXT,
      problems_per_day INTEGER,
      notif_time TEXT,
      timezone TEXT,
      push_token TEXT,
      onboarding_complete INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Additive column for the deployed Worker URL (SPEC section 6c, set in
  // Settings). Config survives schema bumps, so add it out-of-band rather than
  // through the drop/recreate version gate. Ignore the error if it already
  // exists — expo-sqlite has no ADD COLUMN IF NOT EXISTS.
  await db
    .execAsync('ALTER TABLE Config ADD COLUMN worker_url TEXT')
    .catch(() => {});

  // Additive column for self-rated skill level (Beginner | Intermediate |
  // Advanced), collected in onboarding and read by the picker to cap difficulty.
  // Same additive pattern as worker_url — Config survives the version gate.
  await db
    .execAsync('ALTER TABLE Config ADD COLUMN skill_level TEXT')
    .catch(() => {});

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  if (current !== SCHEMA_VERSION) {
    // Breaking change: drop and recreate the attempt-derived tables. Safe for
    // pre-launch dev data only. The old Attempt.result enum
    // (solved | failed | gave_up) is incompatible with the v2 CHECK below.
    await db.execAsync(`
      DROP TABLE IF EXISTS Attempt;
      DROP TABLE IF EXISTS TopicWeakness;
      DROP TABLE IF EXISTS ResurfaceQueue;
    `);
  }

  // SPEC section 4 — Attempt table. result is the v2 4-state enum; source
  // tracks provenance ('auto' from the Worker sync, 'manual' from the log
  // screen); leetcode_submission_id dedupes auto-synced rows.
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS Attempt (
      id TEXT PRIMARY KEY NOT NULL,
      problem_slug TEXT NOT NULL,
      tags TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      result TEXT NOT NULL CHECK (result IN ('optimal', 'solved', 'needed_hints', 'couldnt_solve')),
      source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('auto', 'manual')),
      time_spent_sec INTEGER NOT NULL,
      hints_used INTEGER NOT NULL,
      date TEXT NOT NULL,
      leetcode_submission_id TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_attempt_date ON Attempt (date);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_attempt_submission
      ON Attempt (leetcode_submission_id) WHERE leetcode_submission_id IS NOT NULL;

    -- Per-tag weakness score (SPEC section 5). One row per topic tag; score is
    -- the running 0.7*prev + 0.3*penalty value, higher = weaker.
    CREATE TABLE IF NOT EXISTS TopicWeakness (
      tag TEXT PRIMARY KEY NOT NULL,
      score REAL NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Spaced-repetition resurface schedule (SPEC section 5). A problem enters
    -- here only after a manual needed_hints / couldnt_solve flag. interval_stage
    -- indexes STAGE_DAYS ([3,7,14,30]); clean_solves counts consecutive clean
    -- solves toward removal (2 clears it).
    CREATE TABLE IF NOT EXISTS ResurfaceQueue (
      problem_slug TEXT PRIMARY KEY NOT NULL,
      tags TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      interval_stage INTEGER NOT NULL,
      due_date TEXT NOT NULL,
      clean_solves INTEGER NOT NULL DEFAULT 0,
      added_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_resurface_due ON ResurfaceQueue (due_date);

    -- Local mirror of the public LeetCode problem catalog (fetched from the
    -- Worker's /problems endpoint). Pure cache used for name/number search and
    -- as the picker's candidate pool; safe to drop and re-fetch. slug is the
    -- stable key used to open a problem on leetcode.com.
    CREATE TABLE IF NOT EXISTS Problem (
      slug TEXT PRIMARY KEY NOT NULL,
      frontend_id TEXT,
      title TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      tags TEXT NOT NULL,
      paid_only INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_problem_title ON Problem (title);
    CREATE INDEX IF NOT EXISTS idx_problem_frontend_id ON Problem (frontend_id);

    -- Company → problem mapping from the Worker's /company-tags endpoint
    -- (LeetCode Premium company-tagged lists). Kept in its own table rather than
    -- a column on Problem because the catalog is replaced wholesale on refresh
    -- (DELETE FROM Problem), which would wipe an inline column. Pure cache: the
    -- company name is the display value stored in Config.target_companies so the
    -- picker's matchesCompany filter compares like-for-like. Re-synced per the
    -- Worker's 7-day company-tag cache.
    CREATE TABLE IF NOT EXISTS CompanyProblem (
      company TEXT NOT NULL,
      slug TEXT NOT NULL,
      PRIMARY KEY (company, slug)
    );
    CREATE INDEX IF NOT EXISTS idx_companyproblem_slug ON CompanyProblem (slug);

    -- Concept-quiz results (Learn tab). Kept SEPARATE from Attempt because a
    -- quiz answer is conceptual practice, not a real coding solve: it must never
    -- count toward the streak or be conflated with attempts in Insights. topic
    -- matches a LeetCode topic-tag name so quiz outcomes can nudge the same
    -- TopicWeakness score the picker reads (at reduced weight — see weakness.ts).
    CREATE TABLE IF NOT EXISTS QuizAttempt (
      id TEXT PRIMARY KEY NOT NULL,
      topic TEXT NOT NULL,
      question_id TEXT NOT NULL,
      correct INTEGER NOT NULL,
      date TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_quizattempt_topic ON QuizAttempt (topic);
    CREATE INDEX IF NOT EXISTS idx_quizattempt_date ON QuizAttempt (date);
  `);

  if (current !== SCHEMA_VERSION) {
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }
}
