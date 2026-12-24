import { canonicalTags } from '@/constants/topics';
import { getDb } from '@/db/schema';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

/**
 * Attempt outcome (SPEC section 5, v2 enum):
 *   optimal        — accepted, runtime percentile >= 90
 *   solved         — accepted, below the optimal threshold
 *   needed_hints   — solved but with help (manual flag only)
 *   couldnt_solve  — gave up (manual flag only)
 * optimal / solved can be auto-classified by the Worker; the two struggle
 * states are never auto-set.
 */
export type AttemptResult = 'optimal' | 'solved' | 'needed_hints' | 'couldnt_solve';

/** Row provenance: 'auto' from the Worker sync, 'manual' from the log screen. */
export type AttemptSource = 'auto' | 'manual';

/** Results that count toward the streak (SPEC section 5): a real solve. */
export const SOLVED_RESULTS: readonly AttemptResult[] = ['optimal', 'solved'];

export type Attempt = {
  id: string;
  problem_slug: string;
  tags: string[];
  difficulty: Difficulty;
  result: AttemptResult;
  source: AttemptSource;
  time_spent_sec: number;
  hints_used: number;
  date: string; // ISO date
  leetcode_submission_id: string | null;
};

/** Row shape as stored in SQLite — tags is a JSON string here. */
type AttemptRow = Omit<Attempt, 'tags'> & { tags: string };

/** New attempt input. source defaults to 'manual' and submission id to null. */
export type NewAttempt = Omit<Attempt, 'id' | 'source' | 'leetcode_submission_id'> &
  Partial<Pick<Attempt, 'source' | 'leetcode_submission_id'>>;

function toAttempt(row: AttemptRow): Attempt {
  return { ...row, tags: JSON.parse(row.tags) as string[] };
}

function generateId(): string {
  // Local single-user app — no collision risk beyond one device.
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Screens subscribe to know when attempts change. Focus events alone are not
// reliable on native tabs when returning via a programmatic router.navigate,
// so writers notify listeners directly.
const listeners = new Set<() => void>();

/** Subscribe to attempt-table changes. Returns an unsubscribe function. */
export function subscribeAttempts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyAttemptsChanged(): void {
  for (const listener of listeners) listener();
}

/** Insert one row. Screens should call recordAttempt (src/lib) instead. */
export async function addAttempt(attempt: NewAttempt): Promise<Attempt> {
  const db = await getDb();
  const id = generateId();
  const tags = canonicalTags(attempt.tags);
  const source: AttemptSource = attempt.source ?? 'manual';
  const submissionId = attempt.leetcode_submission_id ?? null;
  const res = await db.runAsync(
    `INSERT INTO Attempt
      (id, problem_slug, tags, difficulty, result, source, time_spent_sec, hints_used, date, leetcode_submission_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    attempt.problem_slug,
    JSON.stringify(tags),
    attempt.difficulty,
    attempt.result,
    source,
    attempt.time_spent_sec,
    attempt.hints_used,
    attempt.date,
    submissionId,
  );
  // Guard: surface a silent no-op write instead of pretending it saved.
  if (res.changes !== 1) {
    throw new Error(`addAttempt: expected 1 row inserted, got ${res.changes}`);
  }
  notifyAttemptsChanged();
  return {
    id,
    ...attempt,
    tags,
    source,
    leetcode_submission_id: submissionId,
  };
}

/**
 * The set of leetcode_submission_id values already stored locally. Used by the
 * Worker sync (src/lib/sync.ts) to skip auto rows that were already inserted,
 * on top of the UNIQUE index that also guards against duplicates.
 */
export async function getExistingSubmissionIds(): Promise<Set<string>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ leetcode_submission_id: string }>(
    'SELECT leetcode_submission_id FROM Attempt WHERE leetcode_submission_id IS NOT NULL',
  );
  return new Set(rows.map((r) => r.leetcode_submission_id));
}

/** How many attempts exist for a problem on one local date. */
export async function countAttemptsOn(problemSlug: string, date: string): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM Attempt WHERE problem_slug = ? AND date = ?',
    problemSlug,
    date,
  );
  return row?.n ?? 0;
}

export async function getAllAttempts(): Promise<Attempt[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<AttemptRow>(
    'SELECT * FROM Attempt ORDER BY date DESC',
  );
  return rows.map(toAttempt);
}

/**
 * Distinct calendar dates (as stored) with >=1 attempt that counts as a solve
 * (result in optimal | solved — SPEC section 5 streak logic).
 */
export async function getSolvedDates(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ date: string }>(
    `SELECT DISTINCT date FROM Attempt
       WHERE result IN ('optimal', 'solved') ORDER BY date DESC`,
  );
  return rows.map((r) => r.date);
}

/** Local calendar date as YYYY-MM-DD in the device timezone. */
export function localDateString(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Current streak: consecutive local calendar days with >=1 'solved'
 * attempt, ending today (or yesterday — today still counts as unbroken
 * until it ends). SPEC section 5 streak logic, device timezone.
 */
export function computeStreak(
  solvedDates: string[],
  today: string = localDateString(),
): number {
  const set = new Set(solvedDates);
  const cursor = new Date(`${today}T00:00:00`);

  // Streak stays alive if today has no solve yet but yesterday did.
  if (!set.has(today)) {
    cursor.setDate(cursor.getDate() - 1);
    if (!set.has(localDateString(cursor))) return 0;
  }

  let streak = 0;
  while (set.has(localDateString(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
