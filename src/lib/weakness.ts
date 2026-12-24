import type { AttemptResult } from '@/db/attempts';
import { canonicalTag, canonicalTags } from '@/constants/topics';
import { getDb, inTransaction } from '@/db/schema';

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
// Quiz-answer weakness nudge (Learn tab). A concept-quiz answer is a weaker
// signal than a real coding attempt, so it moves the score by HALF as much: the
// blend uses a reduced alpha, and the target penalty maps a correct answer to
// the 'solved'-level reward and a wrong answer to the 'needed_hints'-level
// penalty. This lets quiz practice gently steer the picker without being treated
// as (or shown in Insights as) a real solve.
// ---------------------------------------------------------------------------

/** Fraction of a real attempt's weight a quiz answer carries. */
export const QUIZ_WEIGHT = 0.5;

/** Target penalty a quiz answer pulls toward. Correct ≈ a normal 'solved'
 *  success; incorrect ≈ a 'needed_hints' struggle. */
export const QUIZ_PENALTY = {
  correct: PENALTY.solved, // 0.2
  incorrect: PENALTY.needed_hints, // 0.5
} as const;

/**
 * Pure weakness update for a single quiz answer. Uses the same 0.7/0.3 blend but
 * scales the 0.3 pull by QUIZ_WEIGHT, so a quiz nudges the score half as hard as
 * a real attempt (0.85*prev + 0.15*penalty at QUIZ_WEIGHT=0.5).
 */
export function nextWeaknessScoreForQuiz(prev: number, correct: boolean): number {
  const penalty = correct ? QUIZ_PENALTY.correct : QUIZ_PENALTY.incorrect;
  const alpha = 0.3 * QUIZ_WEIGHT;
  return (1 - alpha) * prev + alpha * penalty;
}

/** Pure recompute of one quiz answer across a topic's existing score. */
export function recomputeWeaknessForQuiz(
  current: Readonly<Record<string, number>>,
  topic: string,
  correct: boolean,
): Record<string, number> {
  const prev = current[topic] ?? DEFAULT_WEAKNESS;
  return { [topic]: nextWeaknessScoreForQuiz(prev, correct) };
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
  // Rows written before tags were canonical may use a display label. Rows come
  // weakest first, so the weaker score wins when both forms exist.
  for (const row of rows) map[canonicalTag(row.tag)] ??= row.score;
  return map;
}

/**
 * Recalculate and persist weakness for every tag on a new attempt (SPEC
 * section 5). Reads current scores for just the attempt's tags, applies the
 * pure recompute, and upserts the results.
 */
export async function updateWeaknessForAttempt(
  rawTags: readonly string[],
  result: AttemptResult,
  now: string = new Date().toISOString(),
): Promise<Record<string, number>> {
  const tags = canonicalTags(rawTags);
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

  await inTransaction(db, async () => {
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
 * Recalculate and persist weakness for one topic from a quiz answer, at the
 * reduced quiz weight. Reads the topic's current score, applies the pure quiz
 * recompute, and upserts. Best-effort weakness nudge — the quiz result itself is
 * already stored in QuizAttempt regardless.
 */
export async function updateWeaknessForQuiz(
  rawTopic: string,
  correct: boolean,
  now: string = new Date().toISOString(),
): Promise<number> {
  const topic = canonicalTag(rawTopic);
  const db = await getDb();
  const row = await db.getFirstAsync<{ score: number }>(
    'SELECT score FROM TopicWeakness WHERE tag = ?',
    topic,
  );
  const current: Record<string, number> = {};
  if (row) current[topic] = row.score;

  const next = recomputeWeaknessForQuiz(current, topic, correct);
  const score = next[topic];

  await db.runAsync(
    `INSERT INTO TopicWeakness (tag, score, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(tag) DO UPDATE SET score = excluded.score, updated_at = excluded.updated_at`,
    topic,
    score,
    now,
  );
  return score;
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
  await inTransaction(db, async () => {
    for (const tag of canonicalTags(weakTopics)) {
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
