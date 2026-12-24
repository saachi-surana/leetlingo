// Backup and restore of everything the user produced, as one JSON snapshot kept
// by the Worker. Config (device wiring) and the problem catalog (a cache) are
// left out. Restore replaces the local tables inside one transaction.

import type { SQLiteBindValue } from 'expo-sqlite';

import { getConfig } from '@/db/config';
import { getDb, inTransaction } from '@/db/schema';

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
      const rows = asRows(snapshot.tables[table]);
      await db.execAsync(`DELETE FROM ${table}`);
      for (const row of rows) {
        const columns = info.map((c) => c.name).filter((name) => row[name] !== undefined);
        await db.runAsync(
          `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
          ...columns.map((name) => row[name]),
        );
      }
      counts[table] = rows.length;
    }
  });
  return counts;
}

/** The Worker address and account parameter, or null when none is set. */
async function resolveTarget(): Promise<string | null> {
  const config = await getConfig();
  const base = config?.worker_url?.trim().replace(/\/+$/, '');
  if (!base) return null;
  const account = config?.leetcode_username?.trim();
  return `${base}/backup${account ? `?account=${encodeURIComponent(account)}` : ''}`;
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
    const url = await resolveTarget();
    if (!url) return { ok: false, skipped: true };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(await buildSnapshot()),
    });
    if (!res.ok) return { ok: false, skipped: false, error: `backup HTTP ${res.status}` };
    const body = (await res.json()) as { saved_at?: string };
    return { ok: true, skipped: false, saved_at: body.saved_at };
  } catch (err) {
    return { ok: false, skipped: false, error: String(err) };
  }
}

// A backup uploads every table, so after a sync do it at most this often.
const AUTO_BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
let lastAutoBackupAt = 0;

/** Back up in the background if it has been a while. Failures are ignored. */
export async function maybeAutoBackup(): Promise<void> {
  if (Date.now() - lastAutoBackupAt < AUTO_BACKUP_INTERVAL_MS) return;
  lastAutoBackupAt = Date.now(); // set first so a slow run is not repeated
  await backupNow();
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
    const url = await resolveTarget();
    if (!url) return { ok: false, skipped: true, found: false };
    const res = await fetch(url);
    if (!res.ok) return { ok: false, skipped: false, found: false, error: `backup HTTP ${res.status}` };
    // The Worker wraps what we sent as { exists, snapshot: { saved_at, snapshot } }.
    const body = (await res.json()) as { exists?: boolean; snapshot?: { snapshot?: unknown } };
    raw = body?.exists ? body.snapshot?.snapshot : null;
  } catch (err) {
    return { ok: false, skipped: false, found: false, error: String(err) };
  }
  if (!raw) return { ok: false, skipped: false, found: false };

  const snapshot = upgradeSnapshot(raw);
  if (!snapshot) return { ok: false, skipped: false, found: true, error: 'the backup is damaged' };
  if (snapshot.version > BACKUP_VERSION) {
    return { ok: false, skipped: false, found: true, error: `backup is from a newer app version (v${snapshot.version})` };
  }
  try {
    return { ok: true, skipped: false, found: true, counts: await applySnapshot(snapshot) };
  } catch (err) {
    return { ok: false, skipped: false, found: true, error: String(err) };
  }
}
