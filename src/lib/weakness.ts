import type { AttemptResult } from '@/db/attempts';
import { getDb } from '@/db/schema';

/** Penalty per result (SPEC section 5). Higher = weaker signal. */
export const PENALTY: Record<AttemptResult, number> = {
  couldnt_solve: 1.0,
  needed_hints: 0.5,
  solved: 0.2,
  optimal: 0.05,
};

/** Neutral starting score for a tag with no prior history. */
export const DEFAULT_WEAKNESS = 0.5;

/** A tag's stored weakness score. */
export type TopicWeakness = {
  tag: string;
  score: number;
  updated_at: string; // ISO
};

/**
 * Pure weakness update (SPEC section 5): 0.7*prev + 0.3*penalty. `prev` is the
 * tag's current score, or DEFAULT_WEAKNESS when the tag has no history yet.
 */
export function nextWeaknessScore(prev: number, result: AttemptResult): number {
  return 0.7 * prev + 0.3 * PENALTY[result];
}

/**
 * Pure recompute across a set of existing scores for one attempt. Returns the
 * new score for every tag on the attempt, applying the same result penalty to
 * each. `current` maps tag -> existing score; missing tags start from
 * DEFAULT_WEAKNESS. Input map is not mutated.
 */
export function recomputeWeakness(
  current: Readonly<Record<string, number>>,
  tags: readonly string[],
  result: AttemptResult,
): Record<string, number> {
  const next: Record<string, number> = {};
  for (const tag of tags) {
    const prev = current[tag] ?? DEFAULT_WEAKNESS;
    next[tag] = nextWeaknessScore(prev, result);
  }
  return next;
}

// ---------------------------------------------------------------------------
// DB wrappers (thin — all logic lives in the pure functions above)
// ---------------------------------------------------------------------------

/** Read all stored topic weakness scores. */
export async function getAllWeakness(): Promise<TopicWeakness[]> {
  const db = await getDb();
  return db.getAllAsync<TopicWeakness>(
    'SELECT tag, score, updated_at FROM TopicWeakness ORDER BY score DESC',
  );
}

/** Read stored scores as a tag -> score map (for the picker / recompute). */
export async function getWeaknessMap(): Promise<Record<string, number>> {
  const rows = await getAllWeakness();
  const map: Record<string, number> = {};
  for (const row of rows) map[row.tag] = row.score;
  return map;
}

/**
 * Recalculate and persist weakness for every tag on a new attempt (SPEC
 * section 5). Reads current scores for just the attempt's tags, applies the
 * pure recompute, and upserts the results.
 */
export async function updateWeaknessForAttempt(
  tags: readonly string[],
  result: AttemptResult,
  now: string = new Date().toISOString(),
): Promise<Record<string, number>> {
  if (tags.length === 0) return {};
  const db = await getDb();

  const placeholders = tags.map(() => '?').join(', ');
  const rows = await db.getAllAsync<{ tag: string; score: number }>(
    `SELECT tag, score FROM TopicWeakness WHERE tag IN (${placeholders})`,
    ...tags,
  );
  const current: Record<string, number> = {};
  for (const row of rows) current[row.tag] = row.score;

  const next = recomputeWeakness(current, tags, result);

  await db.withTransactionAsync(async () => {
    for (const [tag, score] of Object.entries(next)) {
      await db.runAsync(
        `INSERT INTO TopicWeakness (tag, score, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(tag) DO UPDATE SET score = excluded.score, updated_at = excluded.updated_at`,
        tag,
        score,
        now,
      );
    }
  });

  return next;
}

/**
 * Seed weakness scores from onboarding weak_topics on day 1, before any real
 * attempt history exists (SPEC section 5 / build order step 3). The listed
 * tags are treated as pre-weighted high. Only inserts tags that are not
 * already present, so it is a safe no-op after history accrues.
 */
export async function seedWeaknessFromTopics(
  weakTopics: readonly string[],
  seedScore = 0.9,
  now: string = new Date().toISOString(),
): Promise<void> {
  if (weakTopics.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const tag of weakTopics) {
      await db.runAsync(
        `INSERT INTO TopicWeakness (tag, score, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(tag) DO NOTHING`,
        tag,
        seedScore,
        now,
      );
    }
  });
}
