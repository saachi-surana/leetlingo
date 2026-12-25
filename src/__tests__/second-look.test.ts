// Bugs found by reading the first run's code again, each with the steps that
// showed it.
import { getTracks } from '@/content';
import { getAllAttempts, type NewAttempt } from '@/db/attempts';
import { getStreakDates } from '@/db/activity';
import { setConfig } from '@/db/config';
import { doneThisWeek } from '@/db/plan';
import { getDb, resetDbForTests } from '@/db/schema';
import { applySnapshot, buildSnapshot, checkSnapshot } from '@/lib/backup';
import { generatePicks } from '@/lib/picker';
import { buildPlan, PRACTICE, PRESETS } from '@/lib/plan';
import { recordAttempt } from '@/lib/recordAttempt';
import { addDays, getAllResurfaceItems } from '@/lib/spacedRepetition';
import { keepRegistered, registerWithWorker } from '@/lib/streakReport';
import { syncFromWorker } from '@/lib/sync';
import { getWeaknessMap, updateWeaknessForQuiz } from '@/lib/weakness';

jest.mock('expo-secure-store', () => ({ getItemAsync: async () => 'a-test-token-0123456789abc' }));
const realFetch = global.fetch;
beforeEach(() => resetDbForTests());
afterEach(() => {
  global.fetch = realFetch;
});

const attempt = (over: Partial<NewAttempt>): NewAttempt => ({ problem_slug: 'x', tags: ['Array'], difficulty: 'Easy', result: 'solved', time_spent_sec: 0, hints_used: 0, date: '2026-01-05', ...over });

/** A Worker that keeps solves until they are acknowledged. */
function fakeWorker(waiting: object[]) {
  const calls: string[] = [];
  const bodies: Record<string, unknown>[] = [];
  let pending = waiting as { leetcode_submission_id: string }[];
  global.fetch = jest.fn(async (url: string, init?: { body?: string }) => {
    const route = new URL(url).pathname;
    calls.push(route);
    const sent = init?.body ? JSON.parse(init.body) : {};
    bodies.push(sent);
    if (route === '/sync-ack') pending = pending.filter((p) => !sent.ids.includes(p.leetcode_submission_id));
    const body = route === '/sync-pull' ? { attempts: pending } : { exists: true };
    return { ok: true, status: 200, json: async () => body };
  }) as unknown as typeof fetch;
  return { calls, bodies, left: () => pending.length };
}

describe('the interview plan', () => {
  const MONDAY = '2026-01-05';
  const date = addDays(MONDAY, 56);
  it.each(PRESETS.flatMap((p) => [15, 30, 45, 90].map((m) => [p.id, m, p] as const)))('%s at %i minutes shows every kind of practice, all week long', (_id, minutesPerDay, preset) => {
    const seen = new Map<string, number>();
    let monday: unknown;
    for (let i = 0; i < 56; i++) {
      const [week] = buildPlan({ preset: preset.id, date, minutesPerDay, from: MONDAY }, getTracks(), new Map(), addDays(MONDAY, i)).weeks;
      if (i % 7 === 0) monday = week.practice;
      expect(week.practice).toEqual(monday); // undone work does not vanish on Wednesday
      expect(week.start).toBe(addDays(MONDAY, i));
      for (const p of week.practice) seen.set(p.kind, (seen.get(p.kind) ?? 0) + 1);
    }
    expect([...seen.keys()].sort()).toEqual(preset.practice.map(([kind]) => kind).sort());
  });
  it('counts down what is done, and always leaves room for lessons', () => {
    const plan = { preset: 'quant', date, minutesPerDay: 45, from: MONDAY };
    const math = (day: number, done: number) => buildPlan({ ...plan, done: { math: done } }, getTracks(), new Map(), addDays(MONDAY, day)).weeks[0].practice.find((p) => p.kind === 'math')?.count;
    expect(math(0, 0)).toBe(5);
    expect(math(3, 2)).toBe(3);
    expect(math(6, 5)).toBeUndefined();
    for (const preset of PRESETS)
      for (let i = 0; i < 49; i++) expect(buildPlan({ ...plan, preset: preset.id }, getTracks(), new Map(), addDays(MONDAY, i)).weeks[0].lessons.length).toBeGreaterThan(0);
  });
  it('never plans more practice in a week than there are minutes', () => {
    for (const p of PRESETS)
      for (const minutesPerDay of [15, 45, 90])
        for (const w of buildPlan({ preset: p.id, date, minutesPerDay }, getTracks(), new Map(), MONDAY).weeks) expect(w.practice.reduce((n, x) => n + x.count * PRACTICE[x.kind].minutes, 0)).toBeLessThanOrEqual(7 * minutesPerDay);
  });
});

describe('one solve that is logged and synced', () => {
  const auto = attempt({ source: 'auto', leetcode_submission_id: '5' });
  it.each([['logged first', 0], ['synced first', 1]])('stays one attempt, and hints still count: %s', async (_name, order) => {
    const both = [attempt({ result: 'needed_hints' }), auto];
    for (const a of order ? both.reverse() : both) await recordAttempt(a);
    expect(await getAllAttempts()).toMatchObject([{ result: 'needed_hints', leetcode_submission_id: '5' }]);
    // A clean solve alone would give 0.41.
    expect((await getWeaknessMap()).Array).toBeGreaterThan(0.42);
    expect(await getAllResurfaceItems()).toHaveLength(1);
  });
  it('keeps the day in the streak when it took hints, or a second try', async () => {
    await recordAttempt(auto);
    await recordAttempt(attempt({ result: 'needed_hints' }));
    await recordAttempt(attempt({ problem_slug: 'y', result: 'couldnt_solve', date: '2026-01-06' }));
    expect(await getStreakDates()).toEqual(['2026-01-05']);
    await recordAttempt({ ...auto, problem_slug: 'y', date: '2026-01-06', leetcode_submission_id: '6' });
    expect((await getStreakDates()).sort()).toEqual(['2026-01-05', '2026-01-06']);
    expect((await doneThisWeek('2026-01-08')).practice.leetcode).toBe(2);
  });
  it('keeps the better word for a clean solve, and other days apart', async () => {
    await recordAttempt(attempt({ time_spent_sec: 600 }));
    await recordAttempt({ ...auto, result: 'optimal' });
    await recordAttempt({ ...auto, date: '2026-01-06', leetcode_submission_id: '6' });
    expect((await getAllAttempts()).map((a) => [a.date, a.result, a.time_spent_sec, a.leetcode_submission_id])).toEqual([['2026-01-06', 'solved', 0, '6'], ['2026-01-05', 'optimal', 600, '5']]);
  });
});

it('a LeetCode review only counts when it is due', async () => {
  await recordAttempt(attempt({ result: 'couldnt_solve' })); // due on the 8th
  for (const date of ['2026-01-06', '2026-01-07', '2026-01-02']) await recordAttempt(attempt({ date }));
  expect(await getAllResurfaceItems()).toMatchObject([{ due_date: '2026-01-08', clean_solves: 0 }]);
  await recordAttempt(attempt({ date: '2026-01-08' }));
  expect(await getAllResurfaceItems()).toMatchObject([{ due_date: '2026-01-15', clean_solves: 1 }]);
});

it('daily picks are new, and repeat solved problems only when nothing is left', async () => {
  await setConfig({ problems_per_day: 3, skill_level: 'Beginner' });
  await generatePicks();
  const all = await (await getDb()).getAllAsync<{ slug: string; difficulty: 'Easy' | 'Medium' | 'Hard' }>('SELECT slug, difficulty FROM Problem');
  for (const p of all.slice(0, 40)) await recordAttempt(attempt({ problem_slug: p.slug, difficulty: p.difficulty }));
  await recordAttempt(attempt({ problem_slug: all[50].slug, result: 'couldnt_solve' }));
  const old = new Set([...all.slice(0, 40), all[50]].map((p) => p.slug));
  for (let i = 0; i < 40; i++) {
    const picks = await generatePicks(undefined, '2026-01-06');
    expect(picks).toHaveLength(3);
    expect(picks.filter((p) => old.has(p.problem_slug))).toEqual([]);
  }
  expect((await generatePicks(undefined, '2026-01-08'))[0]).toMatchObject({ problem_slug: all[50].slug, reason: 'resurface' });
  const few = all.slice(0, 5).map((p) => ({ problem_slug: p.slug, tags: ['Array'], difficulty: 'Easy' as const }));
  expect(await generatePicks(few, '2026-01-06')).toHaveLength(3);
});

it('weak topics count even after a first question was answered', async () => {
  await setConfig({ weak_topics: ['DP'] });
  await updateWeaknessForQuiz('Array', true);
  const before = (await getWeaknessMap()).Array;
  await generatePicks();
  expect(await getWeaknessMap()).toMatchObject({ 'Dynamic Programming': 0.9, Array: before });
});

it('restoring a backup keeps solves that the Worker has already forgotten', async () => {
  await recordAttempt(attempt({}));
  const old = checkSnapshot(JSON.parse(JSON.stringify(await buildSnapshot())));
  resetDbForTests();
  await setConfig({ worker_url: 'https://w.test' });
  await recordAttempt(attempt({ problem_slug: 'both', date: '2026-01-08' })); // logged by hand, then synced
  const worker = fakeWorker([attempt({ problem_slug: 'both', date: '2026-01-08', leetcode_submission_id: '76' }), attempt({ problem_slug: 'new', date: '2026-01-09', leetcode_submission_id: '77' })]);
  await syncFromWorker(true);
  expect(worker.left()).toBe(0);
  await applySnapshot(old);
  await applySnapshot(old); // a second time adds nothing
  expect((await getAllAttempts()).map((a) => a.problem_slug)).toEqual(['new', 'both', 'x']);
});

it('backs up after a sync without new solves', async () => {
  await recordAttempt(attempt({}));
  await setConfig({ worker_url: 'https://w.test' });
  const worker = fakeWorker([]);
  const later = Date.now() + 7 * 3_600_000; // at most one try in 6 hours
  const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
  await syncFromWorker(true);
  await new Promise((r) => setTimeout(r, 20));
  clock.mockRestore();
  expect(worker.calls).toContain('/backup');
});

it('tells the Worker about changes, with the time zone of the phone', async () => {
  await setConfig({ worker_url: 'https://w.test', leetcode_username: 'me', timezone: 'Asia/Tokyo' });
  const worker = fakeWorker([]);
  await registerWithWorker();
  await keepRegistered();
  expect(worker.calls).toEqual(['/register']);
  expect(worker.bodies[0]).toMatchObject({ leetcode_username: 'me', timezone: 'America/New_York' });
  expect(worker.bodies[0]).not.toHaveProperty('push_token'); // so that the Worker keeps its own
  await setConfig({ notif_time: '18:00' });
  await keepRegistered();
  expect(worker.bodies.at(-1)).toMatchObject({ notif_time: '18:00' });
  expect(worker.calls).toHaveLength(2);
});
