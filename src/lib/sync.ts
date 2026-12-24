// Worker sync. Pulls auto-classified Attempt rows the
// Cloudflare Worker has queued (GET /sync-pull), inserts the new ones into
// local SQLite with source='auto', then confirms the inserted submission ids
// (POST /sync-ack) so the Worker drops them from its pending queue.
//
// The Worker base URL is user-configured (Settings > Worker URL, stored in
// Config.worker_url). Sync is a no-op when it is unset.

import {
  getExistingSubmissionIds,
  type AttemptResult,
  type Difficulty,
} from '@/db/attempts';
import { maybeAutoBackup } from '@/lib/backup';
import { recordAttempt } from '@/lib/recordAttempt';
import { callWorker, workerBase } from '@/lib/workerClient';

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

  inFlight = runSync(force).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runSync(loud: boolean): Promise<SyncResult> {
  if (!(await workerBase())) return { pulled: 0, inserted: 0, skipped: true };

  // Mark the attempt time up front so a slow/failing Worker still throttles
  // subsequent focus events.
  lastSyncAt = Date.now();

  let payload: SyncPullResponse;
  try {
    payload = await callWorker<SyncPullResponse>('/sync-pull');
  } catch (err) {
    // A background sync may fail quietly: the app works from local data. A sync
    // the user asked for has to say what is wrong.
    if (loud) throw err;
    return { pulled: 0, inserted: 0, skipped: false };
  }

  const attempts = Array.isArray(payload.attempts) ? payload.attempts : [];
  if (attempts.length === 0) {
    // Lessons and drills are worth a backup on days without a solve too.
    void maybeAutoBackup();
    return { pulled: 0, inserted: 0, skipped: false };
  }

  const existing = await getExistingSubmissionIds();
  const storedIds: string[] = [];
  let inserted = 0;

  for (const a of attempts) {
    const submissionId = a.leetcode_submission_id;
    if (!submissionId) continue;
    if (existing.has(submissionId)) {
      storedIds.push(submissionId); // an earlier acknowledgement got lost
      continue;
    }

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
      inserted += 1;
    } catch {
      // Saving failed. Unless another sync stored this row meanwhile, leave it
      // unacknowledged, so that the Worker keeps it for the next try.
      if (!(await getExistingSubmissionIds()).has(submissionId)) continue;
    }
    existing.add(submissionId);
    storedIds.push(submissionId);
  }

  // Ack every id we now hold locally so the Worker stops serving them. Best
  // effort — if this fails the next pull re-sends them and dedupe skips them.
  if (storedIds.length > 0) {
    try {
      await callWorker('/sync-ack', { body: { ids: storedIds } });
    } catch {
      // The next pull sends them again, and they are recognised above.
    }
  }

  // Keep the cloud backup reasonably fresh off the same trigger as sync, but
  // debounced (see maybeAutoBackup). Fully best-effort — never blocks or fails
  // the sync result.
  void maybeAutoBackup();

  return { pulled: attempts.length, inserted, skipped: false };
}
