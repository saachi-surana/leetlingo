import { addAttempt, countAttemptsOn, getAttemptOn, SOLVED_RESULTS, updateAttempt, type Attempt, type NewAttempt } from '@/db/attempts';
import { addToResurfaceQueue, isStruggleResult, recordResurfaceSolve } from '@/lib/spacedRepetition';
import { updateWeaknessForAttempt } from '@/lib/weakness';

/**
 * Save an attempt and apply everything that follows from it: topic weakness,
 * and the review queue. Every writer (Log, Interview, Worker sync) goes through
 * here; calling addAttempt directly leaves picks and reviews out of date.
 */
export async function recordAttempt(attempt: NewAttempt): Promise<Attempt> {
  // LeetCode only knows that it was accepted. Whoever solved it knows if that
  // took hints, so one solve that arrives from both sides stays one attempt.
  if (attempt.source === 'auto') {
    const logged = await getAttemptOn(attempt.problem_slug, attempt.date, 'manual');
    if (logged && !logged.leetcode_submission_id) {
      const better = attempt.result === 'optimal' && logged.result === 'solved';
      const merged = { ...logged, result: better ? attempt.result : logged.result, leetcode_submission_id: attempt.leetcode_submission_id ?? null };
      await updateAttempt(merged);
      return merged;
    }
  } else {
    const synced = await getAttemptOn(attempt.problem_slug, attempt.date, 'auto');
    if (synced && SOLVED_RESULTS.includes(synced.result)) {
      const struggled = isStruggleResult(attempt.result);
      const merged = { ...synced, result: struggled ? attempt.result : synced.result, time_spent_sec: attempt.time_spent_sec, hints_used: attempt.hints_used };
      await updateAttempt(merged);
      if (struggled) {
        await updateWeaknessForAttempt(merged.tags, merged.result);
        await addToResurfaceQueue(merged, merged.result, merged.date);
      }
      return merged;
    }
  }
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
