// Review queue for everything except LeetCode problems, on the same 3, 7, 14,
// 30 day ladder. Two clean answers in a row, each when due, clear an item.

import { localDateString } from '@/db/attempts';
import { getDb } from '@/db/schema';
import { advanceOnCleanSolve, dueDateForStage } from '@/lib/spacedRepetition';

export type ReviewKind = 'exercise' | 'rubric';
export type ReviewItem = {
  item_id: string;
  kind: ReviewKind;
  track: string;
  /** Lesson id for an exercise, scenario id for a rubric area. */
  source_id: string;
  interval_stage: number;
  due_date: string;
  clean_solves: number;
  added_at: string;
};

export type ReviewTarget = Pick<ReviewItem, 'item_id' | 'kind' | 'track' | 'source_id'>;

/** Queue a missed item, or send one already queued back to the start. */
export async function addReviewItem(target: ReviewTarget, today = localDateString()): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO ReviewItem (item_id, kind, track, source_id, interval_stage, due_date, clean_solves, added_at)
     VALUES (?, ?, ?, ?, 0, ?, 0, ?)
     ON CONFLICT(item_id) DO UPDATE SET interval_stage = 0, due_date = excluded.due_date, clean_solves = 0`,
    target.item_id,
    target.kind,
    target.track,
    target.source_id,
    dueDateForStage(0, today),
    new Date().toISOString(),
  );
}

/**
 * Record an answer to an item that may be queued. A miss (re)queues it. A
 * correct answer only counts once the item is due, so repeating a lesson
 * straight away does not clear it.
 */
export async function recordReviewAnswer(
  target: ReviewTarget,
  correct: boolean,
  today = localDateString(),
): Promise<void> {
  if (!correct) return addReviewItem(target, today);
  const db = await getDb();
  const row = await db.getFirstAsync<ReviewItem>('SELECT * FROM ReviewItem WHERE item_id = ?', target.item_id);
  if (!row || row.due_date > today) return;
  const next = advanceOnCleanSolve(row, today);
  if (next.action === 'remove') {
    await db.runAsync('DELETE FROM ReviewItem WHERE item_id = ?', target.item_id);
    return;
  }
  await db.runAsync(
    'UPDATE ReviewItem SET interval_stage = ?, due_date = ?, clean_solves = ? WHERE item_id = ?',
    next.interval_stage,
    next.due_date,
    next.clean_solves,
    target.item_id,
  );
}

export async function getDueReviews(today = localDateString(), kind?: ReviewKind): Promise<ReviewItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ReviewItem>(
    'SELECT * FROM ReviewItem WHERE due_date <= ? ORDER BY due_date, added_at',
    today,
  );
  return kind ? rows.filter((r) => r.kind === kind) : rows;
}

export async function getAllReviewItems(): Promise<ReviewItem[]> {
  const db = await getDb();
  return db.getAllAsync<ReviewItem>('SELECT * FROM ReviewItem ORDER BY due_date');
}

export async function removeReviewItem(itemId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM ReviewItem WHERE item_id = ?', itemId);
}
