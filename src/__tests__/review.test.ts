import { getAllAttempts, type AttemptResult } from '@/db/attempts';
import { recordAttempt } from '@/lib/recordAttempt';
import {
  addToResurfaceQueue,
  advanceOnCleanSolve,
  dueDateForStage,
  getAllResurfaceItems,
  getDueResurfaceItems,
  recordResurfaceSolve,
} from '@/lib/spacedRepetition';
import {
  DEFAULT_WEAKNESS,
  getWeaknessMap,
  nextWeaknessScore,
  nextWeaknessScoreForQuiz,
  recomputeWeakness,
  updateWeaknessForAttempt,
} from '@/lib/weakness';

const problem = { problem_slug: 'coin-change', tags: ['Dynamic Programming'], difficulty: 'Medium' };
const attempt = (result: AttemptResult, date: string, slug = 'coin-change') => ({
  problem_slug: slug,
  tags: ['DP'],
  difficulty: 'Medium' as const,
  result,
  time_spent_sec: 60,
  hints_used: 0,
  date,
});

// One database per test: reset the module registry's cached connection.
beforeEach(async () => {
  const { getDb } = jest.requireActual<typeof import('@/db/schema')>('@/db/schema');
  const db = await getDb();
  await db.execAsync('DELETE FROM Attempt; DELETE FROM TopicWeakness; DELETE FROM ResurfaceQueue;');
});

describe('weakness scoring', () => {
  it('blends 70/30 toward the penalty', () => {
    expect(nextWeaknessScore(0.5, 'couldnt_solve')).toBeCloseTo(0.65);
    expect(nextWeaknessScore(0.5, 'optimal')).toBeCloseTo(0.365);
  });
  it('stays within 0..1 however long the run', () => {
    let s = 0.5;
    for (let i = 0; i < 200; i++) s = nextWeaknessScore(s, 'couldnt_solve');
    expect(s).toBeLessThanOrEqual(1);
    for (let i = 0; i < 200; i++) s = nextWeaknessScore(s, 'optimal');
    expect(s).toBeCloseTo(0.05);
  });
  it('moves half as far for a quiz answer', () => {
    expect(nextWeaknessScoreForQuiz(0.5, true)).toBeCloseTo(0.455);
  });
  it('does not mutate its input and defaults unknown tags', () => {
    const current = { Array: 0.4 };
    expect(recomputeWeakness(current, ['Array', 'Tree'], 'solved')).toEqual({
      Array: nextWeaknessScore(0.4, 'solved'),
      Tree: nextWeaknessScore(DEFAULT_WEAKNESS, 'solved'),
    });
    expect(current).toEqual({ Array: 0.4 });
  });
  it('survives overlapping writes', async () => {
    await Promise.all(['Array', 'Tree', 'Stack'].map((t) => updateWeaknessForAttempt([t], 'solved')));
    expect(Object.keys(await getWeaknessMap()).sort()).toEqual(['Array', 'Stack', 'Tree']);
  });
});

describe('spaced repetition', () => {
  it('uses the 3, 7, 14, 30 day ladder and clamps', () => {
    expect([0, 1, 2, 3, 9].map((s) => dueDateForStage(s, '2026-01-01'))).toEqual([
      '2026-01-04',
      '2026-01-08',
      '2026-01-15',
      '2026-01-31',
      '2026-01-31',
    ]);
  });
  it('advances once, then clears on the second clean solve', () => {
    const first = advanceOnCleanSolve({ interval_stage: 0, clean_solves: 0 }, '2026-01-04');
    expect(first).toEqual({ action: 'update', interval_stage: 1, due_date: '2026-01-11', clean_solves: 1 });
    expect(advanceOnCleanSolve({ interval_stage: 1, clean_solves: 1 })).toEqual({ action: 'remove' });
  });
  it('queues struggles only, and a new struggle starts over', async () => {
    expect(await addToResurfaceQueue(problem, 'solved', '2026-01-01')).toBe(false);
    await addToResurfaceQueue(problem, 'needed_hints', '2026-01-01');
    await recordResurfaceSolve('coin-change', 'solved', '2026-01-04');
    await addToResurfaceQueue(problem, 'couldnt_solve', '2026-01-11');
    expect(await getAllResurfaceItems()).toMatchObject([{ interval_stage: 0, clean_solves: 0, due_date: '2026-01-14' }]);
  });
  it('lists an item on its due date, not before', async () => {
    await addToResurfaceQueue(problem, 'needed_hints', '2026-01-01');
    expect(await getDueResurfaceItems('2026-01-03')).toHaveLength(0);
    expect(await getDueResurfaceItems('2026-01-04')).toHaveLength(1);
  });
});

describe('recordAttempt', () => {
  it('a logged struggle raises weakness and schedules a review', async () => {
    await recordAttempt(attempt('couldnt_solve', '2026-01-01'));
    expect((await getWeaknessMap())['Dynamic Programming']).toBeCloseTo(0.65);
    expect(await getAllResurfaceItems()).toMatchObject([{ problem_slug: 'coin-change', due_date: '2026-01-04' }]);
    expect((await getAllAttempts())[0].tags).toEqual(['Dynamic Programming']);
  });
  it('a synced solve on the day of the struggle does not count as a clean solve', async () => {
    await recordAttempt(attempt('needed_hints', '2026-01-01'));
    await recordAttempt(attempt('solved', '2026-01-01'));
    expect(await getAllResurfaceItems()).toMatchObject([{ clean_solves: 0 }]);
  });
  it('the same solve logged twice in a day counts once; two days clear it', async () => {
    await recordAttempt(attempt('needed_hints', '2026-01-01'));
    await recordAttempt(attempt('solved', '2026-01-04'));
    await recordAttempt(attempt('solved', '2026-01-04'));
    expect(await getAllResurfaceItems()).toMatchObject([{ clean_solves: 1 }]);
    await recordAttempt(attempt('optimal', '2026-01-11'));
    expect(await getAllResurfaceItems()).toEqual([]);
  });
});
