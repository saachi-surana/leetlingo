import type { Track } from '@/content/types';
import { setConfig } from '@/db/config';
import type { LessonProgress } from '@/db/lessons';
import { getDb, resetDbForTests } from '@/db/schema';
import type { Activity } from '@/db/activity';
import type { Attempt } from '@/db/attempts';
import { calendarWeeks, dailyTotals, formatMinutes, problemBreakdown, tagBreakdown, trackSummaries, weakestSkills } from '@/lib/insights';
import { titleFromSlug } from '@/lib/leetcode';
import { getDailyPicks } from '@/lib/picker';
import { recordAttempt } from '@/lib/recordAttempt';
import { activeTracks, suggestLessons } from '@/lib/today';
import { nextFireDate, parseHHMM } from '@/notifications/schedule';

beforeEach(() => resetDbForTests());

const track = (id: string, n = 4, minutes = 5): Track => ({
  id, title: id, blurb: '', order: 1,
  units: [{ id: 'u', title: '', blurb: '', lessons: Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, title: '', minutes, version: 1, prerequisites: i ? [`${id}${i - 1}`] : [], exerciseCount: 1 })) }],
});
const done = (...ids: string[]) => new Map(ids.map((id) => [id, { lesson_id: id, status: 'completed' } as LessonProgress]));
const ids = (s: ReturnType<typeof suggestLessons>) => s.map((x) => x.lesson.id);

describe('suggestLessons', () => {
  const tracks = [track('a'), track('b'), track('c')];
  it('takes turns between tracks until the goal is covered', () => {
    expect(ids(suggestLessons(tracks, new Map(), 20, '1970-01-01'))).toEqual(['a0', 'b0', 'c0', 'a1']);
    expect(ids(suggestLessons(tracks, new Map(), 5, '1970-01-01'))).toEqual(['a0']);
  });
  it('starts from a different track each day', () => {
    expect(['1970-01-01', '1970-01-02', '1970-01-03', '1970-01-04'].map((d) => ids(suggestLessons(tracks, new Map(), 5, d))[0])).toEqual(['a0', 'b0', 'c0', 'a0']);
  });
  it('puts a half-finished lesson first and skips finished ones', () => {
    const p = done('a0');
    p.set('a2', { lesson_id: 'a2', status: 'in_progress' } as LessonProgress);
    const s = suggestLessons([tracks[0]], p, 10, '1970-01-01');
    expect(ids(s)).toEqual(['a2', 'a1']);
    expect(s[0].resuming).toBe(true);
  });
  it('is empty when everything is done or there are no tracks', () => {
    expect(suggestLessons([track('a', 1)], done('a0'), 10, '1970-01-01')).toEqual([]);
    expect(suggestLessons([], new Map(), 10, '1970-01-01')).toEqual([]);
  });
  it('treats no choice, or only unknown tracks, as all tracks', () => {
    expect(activeTracks(tracks, null)).toHaveLength(3);
    expect(activeTracks(tracks, ['zzz'])).toHaveLength(3);
    expect(activeTracks(tracks, ['b']).map((t) => t.id)).toEqual(['b']);
  });
});

describe('daily picks', () => {
  async function catalog() {
    const db = await getDb();
    for (let i = 0; i < 30; i++)
      await db.runAsync("INSERT INTO Problem (slug, title, difficulty, tags) VALUES (?, 'T', ?, '[]')", `p${i}`, ['Easy', 'Medium', 'Hard'][i % 3]);
  }
  const slugs = (p: { problem_slug: string }[]) => p.map((x) => x.problem_slug);
  it('stay the same all day, even when asked twice at once, and mark solved ones', async () => {
    await catalog();
    const [a, b] = await Promise.all([getDailyPicks('2026-01-01'), getDailyPicks('2026-01-01')]);
    expect(a).toHaveLength(3);
    expect(slugs(b)).toEqual(slugs(a));
    await recordAttempt({ problem_slug: a[1].problem_slug, tags: [], difficulty: 'Easy', result: 'solved', time_spent_sec: 0, hints_used: 0, date: '2026-01-01' });
    const later = await getDailyPicks('2026-01-01');
    expect(slugs(later)).toEqual(slugs(a));
    expect(later.map((p) => p.done)).toEqual([false, true, false]);
  });
  it('are chosen again when a setting behind them changes, but not otherwise', async () => {
    await catalog();
    await setConfig({ problems_per_day: 2 });
    const before = await getDailyPicks('2026-01-01');
    await setConfig({ problems_per_day: 2, notif_time: '08:00' });
    expect(slugs(await getDailyPicks('2026-01-01'))).toEqual(slugs(before));
    await setConfig({ problems_per_day: 5 });
    expect(await getDailyPicks('2026-01-01')).toHaveLength(5);
  });
  it('come from the bundled list without a catalog', async () => {
    const picks = await getDailyPicks('2026-01-01');
    expect(picks).toHaveLength(3);
    expect(picks.every((p) => p.tags.length > 0)).toBe(true);
  });
});

describe('insights', () => {
  const attempt = (slug: string, date: string, tags: string[] = []) => ({ id: slug + date, problem_slug: slug, date, tags, result: 'solved', time_spent_sec: 600 }) as unknown as Attempt;
  const act = (date: string, track: string, seconds: number) => ({ id: date, date, track, seconds, kind: 'lesson', ref_id: 'x' }) as Activity;
  it('merges display labels with LeetCode names', () => {
    expect(tagBreakdown([attempt('a', 'd', ['DP']), attempt('b', 'd', ['Dynamic Programming', 'Array'])])).toEqual([
      { label: 'Dynamic Programming', count: 2 },
      { label: 'Array', count: 1 },
    ]);
  });
  it('groups problems by most recent, attempts oldest first', () => {
    const g = problemBreakdown([attempt('a', '2026-01-03'), attempt('b', '2026-01-02'), attempt('a', '2026-01-01')]);
    expect(g.map((x) => x.slug)).toEqual(['a', 'b']);
    expect(g[0].attempts.map((a) => a.date)).toEqual(['2026-01-01', '2026-01-03']);
  });
  it('builds a calendar that ends today and has no gaps across a clock change', () => {
    const days = dailyTotals([act('2026-03-08', 'dsa', 120)], [attempt('a', '2026-03-08')]);
    const weeks = calendarWeeks(days, '2026-03-10', 3);
    const flat = weeks.flat();
    expect(flat).toHaveLength(21);
    expect(flat[0]?.date).toBe('2026-02-22');
    expect(weeks[2].map((d) => d?.date ?? null)).toEqual(['2026-03-08', '2026-03-09', '2026-03-10', null, null, null, null]);
    expect(weeks[2][0]).toEqual({ date: '2026-03-08', count: 2, minutes: 12 });
  });
  it('summarizes tracks and finds weak skills with enough answers', () => {
    const stats = [
      { track: 'dsa', skill: 'Array', answered: 10, correct: 5, seconds: 0 },
      { track: 'dsa', skill: 'Graph', answered: 2, correct: 0, seconds: 0 },
      { track: 'quant', skill: 'Bayes', answered: 4, correct: 1, seconds: 0 },
      { track: 'quant', skill: 'Counting', answered: 9, correct: 9, seconds: 0 },
    ];
    expect(trackSummaries(['dsa', 'oa'], stats, [act('d', 'dsa', 90)])).toEqual([
      { track: 'dsa', answered: 12, accuracy: 5 / 12, minutes: 1.5 },
      { track: 'oa', answered: 0, accuracy: null, minutes: 0 },
    ]);
    expect(weakestSkills(stats).map((s) => s.skill)).toEqual(['Bayes', 'Array']);
  });
  it('formats time', () => expect([0, 59, 60, 95].map(formatMinutes)).toEqual(['0 min', '59 min', '1 h', '1 h 35 min']));
});

describe('titles and reminders', () => {
  it('turns slugs into titles', () => {
    expect(titleFromSlug('two-sum-ii-input-array-is-sorted')).toBe('Two Sum II Input Array Is Sorted');
    expect(titleFromSlug('best-time-to-buy-and-sell-stock')).toBe('Best Time to Buy and Sell Stock');
  });
  it('fires today if still ahead and nothing is done, otherwise tomorrow', () => {
    const now = new Date(2026, 2, 7, 18, 0);
    expect(nextFireDate(19, 0, false, now)).toEqual(new Date(2026, 2, 7, 19, 0));
    expect(nextFireDate(19, 0, true, now)).toEqual(new Date(2026, 2, 8, 19, 0)); // across the clock change
    expect(nextFireDate(17, 0, false, now)).toEqual(new Date(2026, 2, 8, 17, 0));
  });
  it('validates times', () => {
    expect(parseHHMM('7:05')).toEqual({ hour: 7, minute: 5 });
    expect(['24:00', '12:60', 'noon', ''].map(parseHHMM)).toEqual([null, null, null, null]);
  });
});
