import { addAttempt, countAttemptsOn, type Attempt, type NewAttempt } from '@/db/attempts';
import { addToResurfaceQueue, isStruggleResult, recordResurfaceSolve } from '@/lib/spacedRepetition';
import { updateWeaknessForAttempt } from '@/lib/weakness';

/**
 * Save an attempt and apply everything that follows from it: topic weakness,
 * and the review queue. Every writer (Log, Interview, Worker sync) goes through
 * here; calling addAttempt directly leaves picks and reviews out of date.
 */
export async function recordAttempt(attempt: NewAttempt): Promise<Attempt> {
  // The same solve often arrives twice in a day: once from the Worker and once
  // logged by hand. Only the first counts as a clean solve, and a solve on the
  // day of a struggle does not count at all.
  const alreadyAttemptedToday = (await countAttemptsOn(attempt.problem_slug, attempt.date)) > 0;

  const saved = await addAttempt(attempt);
  await updateWeaknessForAttempt(saved.tags, saved.result);
  if (isStruggleResult(saved.result)) {
    await addToResurfaceQueue(saved, saved.result, saved.date);
  } else if (!alreadyAttemptedToday) {
    await recordResurfaceSolve(saved.problem_slug, saved.result, saved.date);
  }
  return saved;
}
