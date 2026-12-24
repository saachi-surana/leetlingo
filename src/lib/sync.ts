// Worker sync (SPEC section 6c). Pulls auto-classified Attempt rows the
// Cloudflare Worker has queued (GET /sync-pull), inserts the new ones into
// local SQLite with source='auto', then confirms the inserted submission ids
// (POST /sync-ack) so the Worker drops them from its pending queue.
//
// The Worker base URL is user-configured (Settings > Worker URL, stored in
// Config.worker_url). Sync is a no-op when it is unset.

import { getConfig } from '@/db/config';
import {
  getExistingSubmissionIds,
  type AttemptResult,
  type Difficulty,
} from '@/db/attempts';
import { maybeAutoBackup } from '@/lib/backup';
import { recordAttempt } from '@/lib/recordAttempt';

/** Attempt row shape the Worker returns from /sync-pull (see worker AutoAttempt). */
type WorkerAttempt = {
  problem_slug: string;
  tags: string[];
  difficulty: string;
  result: 'optimal' | 'solved';
  source: 'auto';
  time_spent_sec: number;
  hints_used: number;
  date: string;
  leetcode_submission_id: string;
};

type SyncPullResponse = { attempts?: WorkerAttempt[]; count?: number };

/** Result of a sync run, for optional logging/UI. */
export type SyncResult = {
  pulled: number;
  inserted: number;
  skipped: boolean; // true when sync was a no-op (no URL / recently synced)
};

// Skip re-syncing if the last run was within this window — avoids hammering the
// Worker on every tab switch / focus event.
const MIN_SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

// In-memory throttle. Reset on app restart, which is fine — a launch sync is
// cheap and desirable.
let lastSyncAt = 0;
let inFlight: Promise<SyncResult> | null = null;

const VALID_DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];

function normalizeDifficulty(value: string): Difficulty {
  return (VALID_DIFFICULTIES as string[]).includes(value)
    ? (value as Difficulty)
    : 'Medium';
}

/** Trim a trailing slash so `${base}/sync-pull` never doubles up. */
function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/**
 * Pull queued auto rows from the Worker and insert the new ones locally, then
 * ack the inserted ids. Debounced: repeated calls within MIN_SYNC_INTERVAL_MS
 * return a skipped result without touching the network (pass force to override,
 * e.g. a manual "Sync now" button). Concurrent calls share one in-flight run.
 */
export async function syncFromWorker(force = false): Promise<SyncResult> {
  if (!force && Date.now() - lastSyncAt < MIN_SYNC_INTERVAL_MS) {
    return { pulled: 0, inserted: 0, skipped: true };
  }
  // Coalesce overlapping runs (mount + focus firing together).
  if (inFlight) return inFlight;

  inFlight = runSync().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runSync(): Promise<SyncResult> {
  const config = await getConfig();
  const base = config?.worker_url ? normalizeBaseUrl(config.worker_url) : '';
  if (!base) return { pulled: 0, inserted: 0, skipped: true };

  // Mark the attempt time up front so a slow/failing Worker still throttles
  // subsequent focus events.
  lastSyncAt = Date.now();

  let payload: SyncPullResponse;
  try {
    const res = await fetch(`${base}/sync-pull`, { method: 'GET' });
    if (!res.ok) throw new Error(`sync-pull HTTP ${res.status}`);
    payload = (await res.json()) as SyncPullResponse;
  } catch (err) {
    // Network/Worker errors are non-fatal — the app works offline off local
    // data. Surface for debugging without crashing the caller.
    if (__DEV__) console.log('syncFromWorker: pull failed', String(err));
    return { pulled: 0, inserted: 0, skipped: false };
  }

  const attempts = Array.isArray(payload.attempts) ? payload.attempts : [];
  if (attempts.length === 0) return { pulled: 0, inserted: 0, skipped: false };

  const existing = await getExistingSubmissionIds();
  const insertedIds: string[] = [];

  for (const a of attempts) {
    const submissionId = a.leetcode_submission_id;
    if (!submissionId || existing.has(submissionId)) continue; // dedupe

    const result: AttemptResult = a.result === 'optimal' ? 'optimal' : 'solved';
    try {
      await recordAttempt({
        problem_slug: a.problem_slug,
        tags: Array.isArray(a.tags) ? a.tags : [],
        difficulty: normalizeDifficulty(a.difficulty),
        result,
        source: 'auto',
        time_spent_sec: a.time_spent_sec ?? 0,
        hints_used: a.hints_used ?? 0,
        date: a.date,
        leetcode_submission_id: submissionId,
      });
      existing.add(submissionId); // guard against dupes within this batch too
      insertedIds.push(submissionId);
    } catch (err) {
      // A UNIQUE-index collision (row inserted since the read) is expected and
      // benign — treat it as already-synced and still ack it below.
      if (__DEV__) console.log('syncFromWorker: insert skipped', submissionId, String(err));
      insertedIds.push(submissionId);
    }
  }

  // Ack every id we now hold locally so the Worker stops serving them. Best
  // effort — if this fails the next pull re-sends them and dedupe skips them.
  if (insertedIds.length > 0) {
    try {
      await fetch(`${base}/sync-ack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: insertedIds }),
      });
    } catch (err) {
      if (__DEV__) console.log('syncFromWorker: ack failed', String(err));
    }
  }

  // Keep the cloud backup reasonably fresh off the same trigger as sync, but
  // debounced (see maybeAutoBackup). Fully best-effort — never blocks or fails
  // the sync result.
  void maybeAutoBackup();

  return { pulled: attempts.length, inserted: insertedIds.length, skipped: false };
}
