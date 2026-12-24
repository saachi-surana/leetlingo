// Backup / restore. Serializes every local table that holds user-generated data
// (Attempt, QuizAttempt, TopicWeakness, ResurfaceQueue) into a single JSON
// snapshot and ships it to the Worker's /backup endpoint, so a reinstall or data
// loss can be recovered. Restore overwrites the local tables from the last saved
// snapshot.
//
// Additive by design: this wraps the existing DB with plain SELECT * reads and
// bulk writes. It does NOT touch the sync/streak/picker logic — Config and the
// cached Problem/CompanyProblem catalogs are excluded (Config is device/worker
// wiring; the catalogs re-sync from the Worker on their own).

import { getConfig } from '@/db/config';
import { getDb, inTransaction } from '@/db/schema';

// Raw row shapes as stored in SQLite (JSON columns stay strings, flags 0/1).
type AttemptRow = {
  id: string;
  problem_slug: string;
  tags: string;
  difficulty: string;
  result: string;
  source: string;
  time_spent_sec: number;
  hints_used: number;
  date: string;
  leetcode_submission_id: string | null;
};
type QuizAttemptRow = {
  id: string;
  topic: string;
  question_id: string;
  correct: number;
  date: string;
};
type TopicWeaknessRow = { tag: string; score: number; updated_at: string };
type ResurfaceRow = {
  problem_slug: string;
  tags: string;
  difficulty: string;
  interval_stage: number;
  due_date: string;
  clean_solves: number;
  added_at: string;
};

/** Bumped if the snapshot shape ever changes; restore refuses newer versions. */
export const BACKUP_VERSION = 1;

/** The full local-data snapshot, stored verbatim by the Worker. */
export type BackupSnapshot = {
  version: number;
  created_at: string; // client ISO timestamp
  attempts: AttemptRow[];
  quizAttempts: QuizAttemptRow[];
  topicWeakness: TopicWeaknessRow[];
  resurfaceQueue: ResurfaceRow[];
};

/** Trim a trailing slash so `${base}/backup` never doubles up. */
function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/** Resolve the Worker base URL and per-account query suffix from Config. */
async function resolveTarget(): Promise<{ base: string; accountParam: string } | null> {
  const config = await getConfig();
  const base = config?.worker_url ? normalizeBaseUrl(config.worker_url) : '';
  if (!base) return null;
  const account = config?.leetcode_username?.trim();
  const accountParam = account ? `?account=${encodeURIComponent(account)}` : '';
  return { base, accountParam };
}

/** Read every user-data table into a snapshot. Pure read — no writes. */
export async function buildSnapshot(): Promise<BackupSnapshot> {
  const db = await getDb();
  const [attempts, quizAttempts, topicWeakness, resurfaceQueue] = await Promise.all([
    db.getAllAsync<AttemptRow>('SELECT * FROM Attempt'),
    db.getAllAsync<QuizAttemptRow>('SELECT * FROM QuizAttempt'),
    db.getAllAsync<TopicWeaknessRow>('SELECT * FROM TopicWeakness'),
    db.getAllAsync<ResurfaceRow>('SELECT * FROM ResurfaceQueue'),
  ]);
  return {
    version: BACKUP_VERSION,
    created_at: new Date().toISOString(),
    attempts,
    quizAttempts,
    topicWeakness,
    resurfaceQueue,
  };
}

export type BackupResult = {
  ok: boolean;
  skipped: boolean; // true when no Worker URL is configured
  saved_at?: string;
  error?: string;
};

/**
 * Serialize all local user data and POST it to the Worker. Best-effort: returns
 * a skipped result when no Worker URL is set, and surfaces network errors via
 * `error` rather than throwing (auto-backup callers ignore failures).
 */
export async function backupNow(): Promise<BackupResult> {
  const target = await resolveTarget();
  if (!target) return { ok: false, skipped: true };

  const snapshot = await buildSnapshot();
  try {
    const res = await fetch(`${target.base}/backup${target.accountParam}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot),
    });
    if (!res.ok) return { ok: false, skipped: false, error: `backup HTTP ${res.status}` };
    const body = (await res.json()) as { saved_at?: string };
    return { ok: true, skipped: false, saved_at: body.saved_at };
  } catch (err) {
    return { ok: false, skipped: false, error: String(err) };
  }
}

// Debounced auto-backup. runSync calls this after a successful sync so backups
// stay fresh without user action, but no more than once per interval — a backup
// is a full-table upload, wasteful to repeat on every focus-driven sync.
const AUTO_BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
let lastAutoBackupAt = 0;
let autoInFlight: Promise<void> | null = null;

/**
 * Fire a backup at most once per AUTO_BACKUP_INTERVAL_MS. Fully best-effort:
 * swallows all errors (including "no Worker URL") so it can never disrupt the
 * sync flow it hangs off. Concurrent calls share one in-flight run.
 */
export async function maybeAutoBackup(force = false): Promise<void> {
  if (!force && Date.now() - lastAutoBackupAt < AUTO_BACKUP_INTERVAL_MS) return;
  if (autoInFlight) return autoInFlight;

  lastAutoBackupAt = Date.now(); // stamp up front so a slow run still throttles
  autoInFlight = backupNow()
    .then(() => {})
    .catch(() => {})
    .finally(() => {
      autoInFlight = null;
    });
  return autoInFlight;
}

export type RestoreResult = {
  ok: boolean;
  skipped: boolean; // no Worker URL
  found: boolean; // a snapshot existed on the server
  counts?: { attempts: number; quizAttempts: number; topicWeakness: number; resurfaceQueue: number };
  error?: string;
};

/** Coerce an unknown server value into an array of rows (defensive). */
function asRows<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/**
 * Fetch the last saved snapshot and OVERWRITE the local user-data tables with
 * it. Destructive: every existing row in the four tables is deleted first, then
 * replaced from the snapshot, all inside one transaction so a failure leaves the
 * old data intact. Config and the catalog caches are untouched.
 *
 * Callers MUST confirm with the user before invoking — this discards any local
 * data newer than the last backup.
 */
export async function restoreFromBackup(): Promise<RestoreResult> {
  const target = await resolveTarget();
  if (!target) return { ok: false, skipped: true, found: false };

  let snapshot: BackupSnapshot;
  try {
    const res = await fetch(`${target.base}/backup${target.accountParam}`, { method: 'GET' });
    if (!res.ok) return { ok: false, skipped: false, found: false, error: `backup HTTP ${res.status}` };
    const body = (await res.json()) as { exists?: boolean; snapshot?: { snapshot?: BackupSnapshot } };
    // Worker wraps the client payload in { saved_at, snapshot }.
    const inner = body?.snapshot?.snapshot;
    if (!body?.exists || !inner) return { ok: false, skipped: false, found: false };
    snapshot = inner;
  } catch (err) {
    return { ok: false, skipped: false, found: false, error: String(err) };
  }

  if (typeof snapshot.version === 'number' && snapshot.version > BACKUP_VERSION) {
    return {
      ok: false,
      skipped: false,
      found: true,
      error: `backup is from a newer app version (v${snapshot.version})`,
    };
  }

  const attempts = asRows<AttemptRow>(snapshot.attempts);
  const quizAttempts = asRows<QuizAttemptRow>(snapshot.quizAttempts);
  const topicWeakness = asRows<TopicWeaknessRow>(snapshot.topicWeakness);
  const resurfaceQueue = asRows<ResurfaceRow>(snapshot.resurfaceQueue);

  const db = await getDb();
  try {
    await inTransaction(db, async () => {
      await db.execAsync(`
        DELETE FROM Attempt;
        DELETE FROM QuizAttempt;
        DELETE FROM TopicWeakness;
        DELETE FROM ResurfaceQueue;
      `);

      for (const a of attempts) {
        await db.runAsync(
          `INSERT INTO Attempt
            (id, problem_slug, tags, difficulty, result, source, time_spent_sec, hints_used, date, leetcode_submission_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          a.id,
          a.problem_slug,
          a.tags,
          a.difficulty,
          a.result,
          a.source,
          a.time_spent_sec,
          a.hints_used,
          a.date,
          a.leetcode_submission_id ?? null,
        );
      }
      for (const q of quizAttempts) {
        await db.runAsync(
          `INSERT INTO QuizAttempt (id, topic, question_id, correct, date) VALUES (?, ?, ?, ?, ?)`,
          q.id,
          q.topic,
          q.question_id,
          q.correct,
          q.date,
        );
      }
      for (const w of topicWeakness) {
        await db.runAsync(
          `INSERT INTO TopicWeakness (tag, score, updated_at) VALUES (?, ?, ?)`,
          w.tag,
          w.score,
          w.updated_at,
        );
      }
      for (const r of resurfaceQueue) {
        await db.runAsync(
          `INSERT INTO ResurfaceQueue
            (problem_slug, tags, difficulty, interval_stage, due_date, clean_solves, added_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          r.problem_slug,
          r.tags,
          r.difficulty,
          r.interval_stage,
          r.due_date,
          r.clean_solves,
          r.added_at,
        );
      }
    });
  } catch (err) {
    return { ok: false, skipped: false, found: true, error: String(err) };
  }

  return {
    ok: true,
    skipped: false,
    found: true,
    counts: {
      attempts: attempts.length,
      quizAttempts: quizAttempts.length,
      topicWeakness: topicWeakness.length,
      resurfaceQueue: resurfaceQueue.length,
    },
  };
}
