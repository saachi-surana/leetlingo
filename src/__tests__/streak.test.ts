import { computeStreak, localDateString } from '@/db/attempts';
import { addDays } from '@/lib/spacedRepetition';

describe('computeStreak', () => {
  it('is zero with no solves or an old solve', () => {
    expect(computeStreak([], '2026-03-10')).toBe(0);
    expect(computeStreak(['2026-03-08'], '2026-03-10')).toBe(0);
  });
  it('stays alive through today when yesterday counted', () => {
    expect(computeStreak(['2026-03-09', '2026-03-08'], '2026-03-10')).toBe(2);
    expect(computeStreak(['2026-03-10', '2026-03-09', '2026-03-08'], '2026-03-10')).toBe(3);
  });
  it('ignores duplicates and order, and stops at a gap', () => {
    expect(computeStreak(['2026-03-07', '2026-03-10', '2026-03-10', '2026-03-09'], '2026-03-10')).toBe(2);
  });
  it('crosses months, years and leap days', () => {
    expect(computeStreak(['2026-01-01', '2025-12-31', '2025-12-30'], '2026-01-01')).toBe(3);
    expect(computeStreak(['2028-03-01', '2028-02-29', '2028-02-28'], '2028-03-01')).toBe(3);
  });
  it('crosses both daylight-saving changes', () => {
    const run = (last: string, n: number) => Array.from({ length: n }, (_, i) => addDays(last, -i));
    expect(computeStreak(run('2026-03-10', 5), '2026-03-10')).toBe(5); // clocks jump on Mar 8
    expect(computeStreak(run('2026-11-03', 5), '2026-11-03')).toBe(5); // clocks fall back on Nov 1
  });
});

describe('dates', () => {
  it('uses the local day, not UTC', () => {
    expect(localDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDateString(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05');
  });
  it('adds days across DST, months and years', () => {
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-10-31', 3)).toBe('2026-11-03');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});
