import type { Difficulty } from '@/db/attempts';
import {
  BEGINNER_HARD_UNLOCK_THRESHOLD,
  candidateWeight,
  difficultyMixForSkill,
  difficultyQuotas,
  matchesCompany,
  pickDaily,
  type PickerCandidate,
} from '@/lib/picker';
import type { ResurfaceItem } from '@/lib/spacedRepetition';

const c = (problem_slug: string, difficulty: Difficulty, tags: string[] = [], companies?: string[]): PickerCandidate => ({
  problem_slug,
  difficulty,
  tags,
  companies,
});
const due = (problem_slug: string, difficulty = 'Medium'): ResurfaceItem => ({
  problem_slug,
  difficulty,
  tags: [],
  interval_stage: 0,
  due_date: '2026-01-01',
  clean_solves: 0,
  added_at: '',
});
/** Deterministic generator so failures reproduce. */
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const NO_HARD = { Easy: 0.4, Medium: 0.6, Hard: 0 };

describe('difficultyQuotas', () => {
  it.each([0, 1, 2, 3, 5, 7, 10])('always sums to the requested count (%i)', (n) => {
    const q = difficultyQuotas(n);
    expect(q.Easy + q.Medium + q.Hard).toBe(n);
  });
  it('gives the default spread for 10', () => {
    expect(difficultyQuotas(10)).toEqual({ Easy: 3, Medium: 5, Hard: 2 });
  });
  it('never hands a leftover slot to a zero-weight difficulty', () => {
    for (let n = 1; n <= 30; n++) expect(difficultyQuotas(n, NO_HARD).Hard).toBe(0);
  });
});

describe('difficultyMixForSkill', () => {
  it('locks Hard for a beginner until the threshold', () => {
    expect(difficultyMixForSkill('Beginner', BEGINNER_HARD_UNLOCK_THRESHOLD - 1).Hard).toBe(0);
    expect(difficultyMixForSkill('Beginner', BEGINNER_HARD_UNLOCK_THRESHOLD).Hard).toBeGreaterThan(0);
  });
  it('treats a missing level like Advanced', () => {
    expect(difficultyMixForSkill(null, 0)).toEqual(difficultyMixForSkill('Advanced', 0));
  });
  it('gives Intermediate fewer Hards than Advanced', () => {
    expect(difficultyMixForSkill('Intermediate', 0).Hard).toBeLessThan(difficultyMixForSkill('Advanced', 0).Hard);
  });
});

describe('candidateWeight', () => {
  it('averages tag scores and uses 0.5 for unknown tags', () => {
    expect(candidateWeight(c('a', 'Easy', ['Array', 'Tree']), { Array: 0.9 })).toBeCloseTo(0.7);
    expect(candidateWeight(c('a', 'Easy'), {})).toBe(0.5);
  });
});

describe('matchesCompany', () => {
  it('passes everything with no filter and needs a match otherwise', () => {
    expect(matchesCompany(c('a', 'Easy'), [])).toBe(true);
    expect(matchesCompany(c('a', 'Easy'), ['X'])).toBe(false);
    expect(matchesCompany(c('a', 'Easy', [], ['X']), ['X'])).toBe(true);
  });
});

describe('pickDaily', () => {
  const pool = [
    ...Array.from({ length: 10 }, (_, i) => c(`e${i}`, 'Easy')),
    ...Array.from({ length: 10 }, (_, i) => c(`m${i}`, 'Medium')),
    ...Array.from({ length: 10 }, (_, i) => c(`h${i}`, 'Hard')),
  ];
  it('returns nothing for an empty pool', () => {
    expect(pickDaily([])).toEqual([]);
  });
  it('still returns due reviews when the pool is empty', () => {
    expect(pickDaily([], { dueItems: [due('x')] }).map((p) => [p.problem_slug, p.reason])).toEqual([['x', 'resurface']]);
  });
  it('puts due reviews first, caps them at count, and never repeats a slug', () => {
    const picks = pickDaily(pool, { count: 3, dueItems: [due('e1'), due('e1'), due('m1')], rng: seeded(3) });
    expect(picks.slice(0, 2).map((p) => p.problem_slug)).toEqual(['e1', 'm1']);
    expect(new Set(picks.map((p) => p.problem_slug)).size).toBe(3);
    expect(pickDaily(pool, { count: 1, dueItems: [due('a'), due('b')] })).toHaveLength(1);
  });
  it('never picks Hard with a zero-Hard mix, even when the rest runs dry', () => {
    for (let s = 1; s < 40; s++) {
      const picks = pickDaily([c('e', 'Easy'), c('h1', 'Hard'), c('h2', 'Hard')], { count: 3, difficultyMix: NO_HARD, rng: seeded(s) });
      expect(picks.map((p) => p.problem_slug)).toEqual(['e']);
    }
  });
  it('backfills from other difficulties when one runs dry', () => {
    expect(pickDaily([c('h1', 'Hard'), c('h2', 'Hard'), c('h3', 'Hard')], { count: 3, rng: seeded(1) })).toHaveLength(3);
  });
  it('returns the whole pool when count exceeds it', () => {
    expect(pickDaily([c('a', 'Easy'), c('b', 'Medium')], { count: 5, rng: seeded(1) })).toHaveLength(2);
  });
  it('a "DP" weak spot raises the odds of Dynamic Programming problems', () => {
    const two = [c('dp', 'Medium', ['Dynamic Programming']), c('other', 'Medium', ['Array'])];
    const rng = seeded(42);
    let dp = 0;
    for (let i = 0; i < 2000; i++) {
      if (pickDaily(two, { count: 1, weaknessMap: { 'Dynamic Programming': 0.9, Array: 0.1 }, rng })[0].problem_slug === 'dp') dp++;
    }
    expect(dp / 2000).toBeGreaterThan(0.85);
  });
});
