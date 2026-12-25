// Ordered, numbered schema migrations. PRAGMA user_version records the last one
// applied. Never edit a migration that has shipped: add the next number. Each
// runs in its own transaction and must preserve the user's data.

import type { SQLiteDatabase } from 'expo-sqlite';

export type Migration = {
  version: number;
  name: string;
  up: (db: SQLiteDatabase, from: number) => Promise<void>;
};

async function addColumn(db: SQLiteDatabase, table: string, column: string, type: string): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!columns.some((c) => c.name === column)) {
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
}

export const MIGRATIONS: Migration[] = [
  {
    // Everything that existed before migrations were numbered (versions 1-3).
    version: 4,
    name: 'baseline',
    up: async (db, from) => {
      // Versions 1 and 2 used an incompatible Attempt.result enum.
      if (from === 1 || from === 2) {
        await db.execAsync(`
          DROP TABLE IF EXISTS Attempt;
          DROP TABLE IF EXISTS TopicWeakness;
          DROP TABLE IF EXISTS ResurfaceQueue;
        `);
      }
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

        -- One LeetCode attempt. source is 'auto' (Worker sync) or 'manual';
        -- leetcode_submission_id dedupes synced rows.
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

        -- Running weakness per LeetCode tag, 0..1, higher is weaker.
        CREATE TABLE IF NOT EXISTS TopicWeakness (
          tag TEXT PRIMARY KEY NOT NULL,
          score REAL NOT NULL,
          updated_at TEXT NOT NULL
        );

        -- LeetCode problems waiting to come back for review.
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

        -- Caches of the Worker's problem catalog and company lists.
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
        CREATE TABLE IF NOT EXISTS CompanyProblem (
          company TEXT NOT NULL,
          slug TEXT NOT NULL,
          PRIMARY KEY (company, slug)
        );
        CREATE INDEX IF NOT EXISTS idx_companyproblem_slug ON CompanyProblem (slug);

        CREATE TABLE IF NOT EXISTS QuizAttempt (
          id TEXT PRIMARY KEY NOT NULL,
          topic TEXT NOT NULL,
          question_id TEXT NOT NULL,
          correct INTEGER NOT NULL,
          date TEXT NOT NULL
        );
      `);
      await addColumn(db, 'Config', 'worker_url', 'TEXT');
      await addColumn(db, 'Config', 'skill_level', 'TEXT');
    },
  },
  {
    version: 5,
    name: 'tracks, lessons, sessions and activity',
    up: async (db) => {
      await db.execAsync(`
        -- One row per lesson started. state is the resumable session as JSON.
        CREATE TABLE LessonProgress (
          lesson_id TEXT PRIMARY KEY NOT NULL,
          track TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed')),
          best_score REAL,
          completions INTEGER NOT NULL DEFAULT 0,
          state TEXT,
          updated_at TEXT NOT NULL,
          completed_at TEXT
        );
        CREATE INDEX idx_lessonprogress_track ON LessonProgress (track);

        CREATE TABLE ExerciseAttempt (
          id TEXT PRIMARY KEY NOT NULL,
          exercise_id TEXT NOT NULL,
          lesson_id TEXT NOT NULL,
          track TEXT NOT NULL,
          skill TEXT,
          correct INTEGER NOT NULL,
          response TEXT,
          seconds INTEGER NOT NULL DEFAULT 0,
          date TEXT NOT NULL
        );
        CREATE INDEX idx_exerciseattempt_date ON ExerciseAttempt (date);
        CREATE INDEX idx_exerciseattempt_track ON ExerciseAttempt (track, skill);

        -- Anything except a LeetCode problem that should come back for review:
        -- a missed exercise, or a weak area from a design session.
        CREATE TABLE ReviewItem (
          item_id TEXT PRIMARY KEY NOT NULL,
          kind TEXT NOT NULL CHECK (kind IN ('exercise', 'rubric')),
          track TEXT NOT NULL,
          source_id TEXT NOT NULL,
          interval_stage INTEGER NOT NULL,
          due_date TEXT NOT NULL,
          clean_solves INTEGER NOT NULL DEFAULT 0,
          added_at TEXT NOT NULL
        );
        CREATE INDEX idx_reviewitem_due ON ReviewItem (due_date);

        CREATE TABLE OaSession (
          id TEXT PRIMARY KEY NOT NULL,
          project_id TEXT NOT NULL,
          lang TEXT,
          levels_passed INTEGER NOT NULL DEFAULT 0,
          levels_total INTEGER NOT NULL,
          score INTEGER,
          duration_sec INTEGER NOT NULL DEFAULT 0,
          result_code TEXT,
          date TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE UNIQUE INDEX idx_oasession_code ON OaSession (result_code) WHERE result_code IS NOT NULL;

        -- notes, seconds, hints and scores are JSON objects keyed by step.
        CREATE TABLE DesignSession (
          id TEXT PRIMARY KEY NOT NULL,
          scenario_id TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed')),
          step INTEGER NOT NULL DEFAULT 0,
          notes TEXT NOT NULL DEFAULT '{}',
          seconds TEXT NOT NULL DEFAULT '{}',
          hints TEXT NOT NULL DEFAULT '{}',
          scores TEXT NOT NULL DEFAULT '{}',
          started_at TEXT NOT NULL,
          completed_at TEXT
        );

        CREATE TABLE DrillResult (
          id TEXT PRIMARY KEY NOT NULL,
          kind TEXT NOT NULL,
          mode TEXT NOT NULL,
          correct INTEGER NOT NULL,
          total INTEGER NOT NULL,
          score REAL NOT NULL,
          duration_sec INTEGER NOT NULL,
          detail TEXT NOT NULL DEFAULT '{}',
          date TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE INDEX idx_drillresult_kind ON DrillResult (kind, mode);

        -- One row per finished piece of practice. This is what keeps a streak.
        CREATE TABLE DailyActivity (
          id TEXT PRIMARY KEY NOT NULL,
          date TEXT NOT NULL,
          kind TEXT NOT NULL,
          track TEXT NOT NULL,
          ref_id TEXT NOT NULL,
          seconds INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX idx_dailyactivity_date ON DailyActivity (date);

        -- The day's LeetCode picks, so they do not change on every visit.
        CREATE TABLE DailyPick (
          date TEXT NOT NULL,
          position INTEGER NOT NULL,
          pick TEXT NOT NULL,
          PRIMARY KEY (date, position)
        );

        -- Old quiz answers become exercise answers; the ids carried over.
        INSERT INTO ExerciseAttempt (id, exercise_id, lesson_id, track, skill, correct, date)
          SELECT id, question_id, 'dsa-' || lower(replace(topic, ' ', '-')), 'dsa', topic, correct, date
          FROM QuizAttempt;
        DROP TABLE QuizAttempt;
      `);
      await addColumn(db, 'Config', 'active_tracks', 'TEXT');
      await addColumn(db, 'Config', 'daily_goal_minutes', 'INTEGER');
      await addColumn(db, 'Config', 'streak_leetcode_only', 'INTEGER NOT NULL DEFAULT 0');
    },
  },
  {
    version: 6,
    name: 'small device state, such as a running timer',
    up: async (db) => {
      await db.execAsync('CREATE TABLE DeviceState (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);');
    },
  },
  {
    version: 7,
    name: 'switch for the optional Claude features',
    up: (db) => addColumn(db, 'Config', 'ai_enabled', 'INTEGER NOT NULL DEFAULT 0'),
  },
  {
    version: 8,
    name: 'interview plan',
    up: async (db) => {
      await db.execAsync(`
        -- One plan at a time. The weeks are computed, never stored.
        CREATE TABLE InterviewPlan (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          preset TEXT NOT NULL,
          company TEXT,
          date TEXT NOT NULL,
          minutes_per_day INTEGER NOT NULL,
          created_at TEXT NOT NULL
        );`);
    },
  },
  {
    version: 9,
    name: 'interview stories',
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE Story (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          problem TEXT NOT NULL DEFAULT '',
          actions TEXT NOT NULL DEFAULT '',
          result TEXT NOT NULL DEFAULT '',
          learned TEXT NOT NULL DEFAULT '',
          themes TEXT NOT NULL DEFAULT '[]',
          updated_at TEXT NOT NULL
        );`);
    },
  },
];

export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

/** Bring the database up to date, or up to `target` in tests. */
export async function migrate(db: SQLiteDatabase, target: number = SCHEMA_VERSION): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let current = row?.user_version ?? 0;
  if (current > SCHEMA_VERSION) {
    throw new Error(`This data was saved by a newer version of the app (schema ${current}).`);
  }
  for (const m of MIGRATIONS) {
    if (m.version <= current || m.version > target) continue;
    await db.withTransactionAsync(async () => {
      await m.up(db, current);
      await db.execAsync(`PRAGMA user_version = ${m.version}`);
    });
    current = m.version;
  }
}
