import { getDb } from '@/db/schema';
import { localDateString, type AttemptResult } from '@/db/attempts';

/** Interval ladder in days. Two clean solves clear an item, so for now only the
 *  first two steps are reached. */
export const STAGE_DAYS = [3, 7, 14, 30] as const;

/** Consecutive clean solves that remove an item from the queue. */
export const CLEAN_SOLVES_TO_CLEAR = 2;

/** A problem scheduled to resurface. */
export type ResurfaceItem = {
  problem_slug: string;
  tags: string[];
  difficulty: string;
  interval_stage: number; // index into STAGE_DAYS
  due_date: string; // ISO date (YYYY-MM-DD)
  clean_solves: number;
  added_at: string; // ISO
};

/** Row shape in SQLite — tags is a JSON string. */
type ResurfaceRow = Omit<ResurfaceItem, 'tags'> & { tags: string };

function toItem(row: ResurfaceRow): ResurfaceItem {
  return { ...row, tags: JSON.parse(row.tags) as string[] };
}

/** A result triggers resurfacing only when manually flagged as a struggle. */
export function isStruggleResult(result: AttemptResult): boolean {
  return result === 'needed_hints' || result === 'couldnt_solve';
}

/** A "clean" solve is one that used no help. */
export function isCleanSolve(result: AttemptResult): boolean {
  return result === 'optimal' || result === 'solved';
}

/**
 * Add `days` to an ISO date string, returning YYYY-MM-DD. Pure — date math in
 * local time so due dates line up with the streak/localDateString convention.
 */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return localDateString(d);
}

/** Due date for a given stage index, measured from `from`. */
export function dueDateForStage(stage: number, from: string): string {
  const clamped = Math.max(0, Math.min(stage, STAGE_DAYS.length - 1));
  return addDays(from, STAGE_DAYS[clamped]);
}

// ---------------------------------------------------------------------------
// Pure state transitions — take current item state, return the next state.
// ---------------------------------------------------------------------------

/** Result of applying a solved attempt to a queued item. */
export type AdvanceResult =
  | { action: 'remove' }
  | { action: 'update'; interval_stage: number; due_date: string; clean_solves: number };

/**
 * Apply a clean solve to a queued item. Advances the interval
 * one stage (capped at the last) and increments the clean-solve counter;
 * removes the item once it reaches CLEAN_SOLVES_TO_CLEAR consecutive clean
 * solves. Pure — no DB access.
 */
export function advanceOnCleanSolve(
  item: Pick<ResurfaceItem, 'interval_stage' | 'clean_solves'>,
  today: string = localDateString(),
): AdvanceResult {
  const cleanSolves = item.clean_solves + 1;
  if (cleanSolves >= CLEAN_SOLVES_TO_CLEAR) return { action: 'remove' };

  const nextStage = Math.min(item.interval_stage + 1, STAGE_DAYS.length - 1);
  return {
    action: 'update',
    interval_stage: nextStage,
    due_date: dueDateForStage(nextStage, today),
    clean_solves: cleanSolves,
  };
}

// ---------------------------------------------------------------------------
// DB wrappers
// ---------------------------------------------------------------------------

/**
 * Enqueue a problem for resurfacing after a struggle flag (needed_hints /
 * couldnt_solve). No-op for non-struggle results. If the slug is already
 * queued, resets it to the first stage and clears the clean-solve counter,
 * since a fresh struggle means it is not learned yet.
 */
export async function addToResurfaceQueue(
  problem: { problem_slug: string; tags: readonly string[]; difficulty: string },
  result: AttemptResult,
  today: string = localDateString(),
  now: string = new Date().toISOString(),
): Promise<boolean> {
  if (!isStruggleResult(result)) return false;
  const db = await getDb();
  const due = dueDateForStage(0, today);
  await db.runAsync(
    `INSERT INTO ResurfaceQueue
       (problem_slug, tags, difficulty, interval_stage, due_date, clean_solves, added_at)
     VALUES (?, ?, ?, 0, ?, 0, ?)
     ON CONFLICT(problem_slug) DO UPDATE SET
       tags = excluded.tags,
       difficulty = excluded.difficulty,
       interval_stage = 0,
       due_date = excluded.due_date,
       clean_solves = 0`,
    problem.problem_slug,
    JSON.stringify([...problem.tags]),
    problem.difficulty,
    due,
    now,
  );
  return true;
}

/**
 * Apply a solved attempt to a queued problem. On a clean solve, advances the
 * interval / removes after two consecutive clean solves (advanceOnCleanSolve).
 * A non-clean result is a struggle and is handled by addToResurfaceQueue
 * instead, so this only acts on clean solves. No-op if the slug is not queued.
 */
export async function recordResurfaceSolve(
  problemSlug: string,
  result: AttemptResult,
  today: string = localDateString(),
): Promise<void> {
  if (!isCleanSolve(result)) return;
  const db = await getDb();
  const row = await db.getFirstAsync<ResurfaceRow>(
    'SELECT * FROM ResurfaceQueue WHERE problem_slug = ?',
    problemSlug,
  );
  // As for questions: a solve only counts once the review is due. This also
  // ignores an older solve that arrives late.
  if (!row || row.due_date > today) return;

  const outcome = advanceOnCleanSolve(toItem(row), today);
  if (outcome.action === 'remove') {
    await db.runAsync('DELETE FROM ResurfaceQueue WHERE problem_slug = ?', problemSlug);
    return;
  }
  await db.runAsync(
    `UPDATE ResurfaceQueue
       SET interval_stage = ?, due_date = ?, clean_solves = ?
     WHERE problem_slug = ?`,
    outcome.interval_stage,
    outcome.due_date,
    outcome.clean_solves,
    problemSlug,
  );
}

/** Today's due resurface items (due_date <= today), soonest first. */
export async function getDueResurfaceItems(
  today: string = localDateString(),
): Promise<ResurfaceItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ResurfaceRow>(
    'SELECT * FROM ResurfaceQueue WHERE due_date <= ? ORDER BY due_date ASC',
    today,
  );
  return rows.map(toItem);
}

/** All queued items (for the picker to avoid double-scheduling). */
export async function getAllResurfaceItems(): Promise<ResurfaceItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ResurfaceRow>(
    'SELECT * FROM ResurfaceQueue ORDER BY due_date ASC',
  );
  return rows.map(toItem);
}
