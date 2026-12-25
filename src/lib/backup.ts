// Backup and restore of everything the user produced, as one JSON snapshot kept
// by the Worker. Config (device wiring) and the problem catalog (a cache) are
// left out. Restore replaces the local tables inside one transaction.

import type { SQLiteBindValue, SQLiteStatement } from 'expo-sqlite';

import { getConfig } from '@/db/config';
import { getDb, inTransaction } from '@/db/schema';
import { getDeviceState, setDeviceState } from '@/db/sessions';
import { callWorker, workerBase } from '@/lib/workerClient';

/**
 * 1: Attempt, QuizAttempt, TopicWeakness and ResurfaceQueue as named lists.
 * 2: every table below, under `tables`.
 */
export const BACKUP_VERSION = 2;

/** Tables holding user data. A new one belongs here in the same change. */
export const BACKUP_TABLES = [
  'Attempt',
  'TopicWeakness',
  'ResurfaceQueue',
  'LessonProgress',
  'ExerciseAttempt',
  'ReviewItem',
  'OaSession',
  'DesignSession',
  'DrillResult',
  'DailyActivity',
  'InterviewPlan',
  'Story',
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

type Row = Record<string, SQLiteBindValue>;
export type BackupSnapshot = {
  version: number;
  created_at: string;
  tables: Partial<Record<BackupTable, Row[]>>;
};

const asRows = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);

/** Turn any supported snapshot into the current shape. Null if unusable. */
export function upgradeSnapshot(raw: unknown): BackupSnapshot | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const s = raw as Record<string, unknown>;
  const version = typeof s.version === 'number' ? s.version : 1;
  const created_at = typeof s.created_at === 'string' ? s.created_at : '';
  if (version === 1) {
    // Any other JSON has no version either. Restoring it would wipe everything.
    if (!Array.isArray(s.attempts)) return null;
    return {
      version: BACKUP_VERSION,
      created_at,
      tables: {
        Attempt: asRows(s.attempts),
        TopicWeakness: asRows(s.topicWeakness),
        ResurfaceQueue: asRows(s.resurfaceQueue),
        // Same mapping as the database migration that retired QuizAttempt.
        ExerciseAttempt: asRows(s.quizAttempts).map((q) => ({
          id: q.id,
          exercise_id: q.question_id,
          lesson_id: `dsa-${String(q.topic).toLowerCase().replace(/ /g, '-')}`,
          track: 'dsa',
          skill: q.topic,
          correct: q.correct,
          date: q.date,
        })),
      },
    };
  }
  if (typeof s.tables !== 'object' || s.tables === null) return null;
  if (version <= BACKUP_VERSION && !BACKUP_TABLES.some((t) => Array.isArray((s.tables as Record<string, unknown>)[t]))) return null;
  return { version, created_at, tables: s.tables as BackupSnapshot['tables'] };
}

export async function buildSnapshot(): Promise<BackupSnapshot> {
  const db = await getDb();
  const tables: BackupSnapshot['tables'] = {};
  for (const table of BACKUP_TABLES) tables[table] = await db.getAllAsync<Row>(`SELECT * FROM ${table}`);
  return { version: BACKUP_VERSION, created_at: new Date().toISOString(), tables };
}

/** Replace all local user data with a snapshot. Returns rows restored per table. */
export async function applySnapshot(snapshot: BackupSnapshot): Promise<Record<BackupTable, number>> {
  const db = await getDb();
  const counts = {} as Record<BackupTable, number>;
  await inTransaction(db, async () => {
    for (const table of BACKUP_TABLES) {
      // Column names come from our own schema, never from the snapshot.
      const info = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
      const saved = asRows(snapshot.tables[table]);
      const rows = [...saved];
      if (table === 'Attempt') {
        // The Worker forgets a solve once this phone has it, so a solve that is
        // newer than the backup exists nowhere else.
        const known = new Set(rows.map((r) => r.leetcode_submission_id));
        const synced = await db.getAllAsync<Row>("SELECT * FROM Attempt WHERE leetcode_submission_id IS NOT NULL");
        const ids = new Set(rows.map((r) => r.id));
        rows.push(...synced.filter((r) => !known.has(r.leetcode_submission_id) && !ids.has(r.id)));
      }
      await db.execAsync(`DELETE FROM ${table}`);
      // Rows of one table nearly always have the same columns, so a statement
      // is prepared once and reused: a year of practice is 16,000 rows.
      const statements = new Map<string, SQLiteStatement>();
      try {
        for (const row of rows) {
          const columns = info.map((c) => c.name).filter((name) => row[name] !== undefined);
          const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
          const statement = statements.get(sql) ?? (await db.prepareAsync(sql));
          statements.set(sql, statement);
          await statement.executeAsync(columns.map((name) => row[name]));
        }
      } finally {
        for (const s of statements.values()) await s.finalizeAsync();
      }
      counts[table] = saved.length;
    }
  });
  return counts;
}

export const countRows = (s: BackupSnapshot): number => BACKUP_TABLES.reduce((n, t) => n + asRows(s.tables[t]).length, 0);

/** Set once this installation has saved or restored a cloud backup, or found
 *  that there was none. Until then it may not overwrite one by itself. */
const MAY_OVERWRITE = 'cloud-backup-linked';

/** The backup route, or null when no Worker is set. */
async function backupPath(): Promise<string | null> {
  if (!(await workerBase())) return null;
  const account = (await getConfig())?.leetcode_username?.trim();
  return `/backup${account ? `?account=${encodeURIComponent(account)}` : ''}`;
}

/** Columns the app parses. One bad value would break a screen for good. */
const JSON_COLUMNS: Partial<Record<BackupTable, string[]>> = {
  Attempt: ['tags'],
  ResurfaceQueue: ['tags'],
  DesignSession: ['notes', 'seconds', 'hints', 'scores'],
  DrillResult: ['detail'],
  Story: ['themes'],
};
const DATE_COLUMNS = ['date', 'due_date'];

function isDamaged(s: BackupSnapshot): boolean {
  return BACKUP_TABLES.some((table) =>
    asRows(s.tables[table]).some((row) => {
      if (typeof row !== 'object' || row === null) return true;
      if (DATE_COLUMNS.some((c) => row[c] !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(row[c])))) return true;
      try {
        for (const c of JSON_COLUMNS[table] ?? []) if (row[c] !== undefined && typeof JSON.parse(String(row[c])) !== 'object') return true;
        return false;
      } catch {
        return true;
      }
    }),
  );
}

/** A snapshot this version can restore, or an error that says why not. */
export function checkSnapshot(raw: unknown): BackupSnapshot {
  const snapshot = upgradeSnapshot(raw);
  if (!snapshot) throw new Error('the backup is damaged');
  if (snapshot.version > BACKUP_VERSION) throw new Error(`backup is from a newer app version (v${snapshot.version})`);
  if (isDamaged(snapshot)) throw new Error('the backup is damaged');
  return snapshot;
}

/** Read a backup file. Nothing is changed yet, so the user can still say no. */
export function parseBackupFile(text: string): BackupSnapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That is not a LeetLingo backup file.');
  }
  if (!upgradeSnapshot(raw)) throw new Error('That is not a LeetLingo backup file.');
  return checkSnapshot(raw);
}

export type BackupResult = {
  ok: boolean;
  skipped: boolean; // true when no Worker URL is configured
  saved_at?: string;
  error?: string;
};

/** Upload a snapshot. Never throws. */
export async function backupNow(): Promise<BackupResult> {
  try {
    const path = await backupPath();
    if (!path) return { ok: false, skipped: true };
    const snapshot = await buildSnapshot();
    if (countRows(snapshot) === 0) return { ok: false, skipped: false, error: 'there is nothing on this phone to back up yet' };
    const body = await callWorker<{ saved_at?: string }>(path, { body: snapshot, timeoutMs: 60_000 });
    await setDeviceState(MAY_OVERWRITE, true);
    return { ok: true, skipped: false, saved_at: body.saved_at };
  } catch (err) {
    return { ok: false, skipped: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// A backup uploads every table, so after a sync do it at most this often.
const AUTO_BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
let lastAutoBackupAt = 0;

/**
 * Back up in the background if it has been a while. Failures are ignored. A new
 * phone never replaces an existing backup this way: the user might be about to
 * restore it.
 */
export async function maybeAutoBackup(): Promise<void> {
  if (Date.now() - lastAutoBackupAt < AUTO_BACKUP_INTERVAL_MS) return;
  lastAutoBackupAt = Date.now(); // set first so a slow run is not repeated
  try {
    if (!(await getDeviceState<boolean>(MAY_OVERWRITE))) {
      const path = await backupPath();
      if (!path) return;
      const existing = await callWorker<{ exists?: boolean }>(path, { timeoutMs: 60_000 });
      if (existing.exists !== false) return;
    }
    if (!(await backupNow()).ok) lastAutoBackupAt = 0;
  } catch {
    // Offline or refused. The next sync tries again.
    lastAutoBackupAt = 0;
  }
}

export type RestoreResult = {
  ok: boolean;
  skipped: boolean; // no Worker URL
  found: boolean; // a snapshot existed on the server
  counts?: Record<BackupTable, number>;
  error?: string;
};

/**
 * Replace local data with the last backup. Callers must confirm with the user
 * first: anything newer than the backup is lost.
 */
export async function restoreFromBackup(): Promise<RestoreResult> {
  let raw: unknown;
  try {
    const path = await backupPath();
    if (!path) return { ok: false, skipped: true, found: false };
    // The Worker wraps what we sent as { exists, snapshot: { saved_at, snapshot } }.
    const body = await callWorker<{ exists?: boolean; snapshot?: { snapshot?: unknown } }>(path, { timeoutMs: 60_000 });
    raw = body?.exists ? body.snapshot?.snapshot : null;
  } catch (err) {
    return { ok: false, skipped: false, found: false, error: err instanceof Error ? err.message : String(err) };
  }
  if (!raw) return { ok: false, skipped: false, found: false };

  try {
    const counts = await applySnapshot(checkSnapshot(raw));
    await setDeviceState(MAY_OVERWRITE, true);
    return { ok: true, skipped: false, found: true, counts };
  } catch (err) {
    return { ok: false, skipped: false, found: true, error: err instanceof Error ? err.message : String(err) };
  }
}
