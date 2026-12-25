// The app's own client code against the real Worker, both on this machine.
// Started by e2e.mjs. The steps follow one user, so they run in order.

import { logActivity } from '@/db/activity';
import { getAllAttempts, localDateString } from '@/db/attempts';
import { setConfig } from '@/db/config';
import { ensureCompanyTagsSynced, ensureProblemsSynced, searchProblems } from '@/db/problems';
import { resetDbForTests } from '@/db/schema';
import { EMPTY_STORY, getStories, saveStory } from '@/db/stories';
import { askHint } from '@/lib/ai';
import { backupNow, maybeAutoBackup, restoreFromBackup } from '@/lib/backup';
import { recordAttempt } from '@/lib/recordAttempt';
import { addDays } from '@/lib/spacedRepetition';
import { registerWithWorker, reportStreakSafe } from '@/lib/streakReport';
import { syncFromWorker } from '@/lib/sync';
import { callWorker, setWorkerToken } from '@/lib/workerClient';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: async (k: string) => store.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => void store.set(k, v),
    deleteItemAsync: async (k: string) => void store.delete(k),
  };
});

const WORKER = process.env.E2E_WORKER!;
const FAKE = process.env.E2E_FAKE!;
const TOKEN = process.env.E2E_TOKEN!;
const USER = 'made-up-user';
const POLL = '0 */3 * * *';
const REMINDER = '14,29,44,59 * * * *';
const { realFetch } = globalThis as unknown as { realFetch: typeof fetch };

const fake = async <T>(path: string, body?: unknown): Promise<T> =>
  (await realFetch(FAKE + path, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) })).json() as Promise<T>;
type Seen = { pushes: { to: string; title: string; body: string }[]; refused: string[]; polls: number };
const seen = () => fake<Seen>('/seen');
/** Let one of the Worker's schedules run, as if it were this moment. */
async function cron(schedule: string, at: Date = new Date()): Promise<void> {
  const res = await realFetch(`${WORKER}/cdn-cgi/handler/scheduled?cron=${encodeURIComponent(schedule)}&time=${at.getTime()}`);
  expect([res.status, await res.text()]).toEqual([200, 'ok']);
}
const solve = (id: number, slug: string, at: Date) => ({ id: String(id), title: slug, titleSlug: slug, timestamp: String(Math.floor(at.getTime() / 1000)) });
/** A clock time on the phone's own calendar, some days from today. */
const at = (days: number, hour: number, minute: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, hour, minute);
};
const signIn = () => setConfig({ worker_url: `${WORKER}/`, leetcode_username: USER, notif_time: '19:00' });

beforeAll(async () => {
  global.fetch = realFetch;
  resetDbForTests();
  await fake('/reset', {});
  await fake('/set', { username: USER });
  await signIn();
});
afterAll(async () => expect((await seen()).refused).toEqual([]));

describe('a wrong or missing token', () => {
  it.each([['wrong', 'x'.repeat(64)], ['missing', null]])('%s: every request is refused, and nothing changes', async (_, token) => {
    await setWorkerToken(token);
    await expect(registerWithWorker()).rejects.toMatchObject({ problem: 'unauthorized', status: 401 });
    await expect(syncFromWorker(true)).rejects.toMatchObject({ problem: 'unauthorized' });
    await recordAttempt({ problem_slug: 'kept', tags: [], difficulty: 'Easy', result: 'solved', time_spent_sec: 60, hints_used: 0, date: localDateString() });
    expect(await backupNow()).toMatchObject({ ok: false, error: expect.stringContaining('refused the access token') });
    expect(await restoreFromBackup()).toMatchObject({ ok: false, error: expect.stringContaining('refused the access token') });
    expect((await getAllAttempts()).some((a) => a.problem_slug === 'kept')).toBe(true);
    for (const path of ['/register', '/sync-pull', '/sync-ack', '/poll', '/problems', '/company-tags', '/backup', '/activity', '/ai', '/nowhere'])
      expect([path, (await realFetch(WORKER + path, token ? { headers: { Authorization: `Bearer ${token}` } } : {})).status]).toEqual([path, 401]);
    expect((await realFetch(`${WORKER}/health`)).status).toBe(200);
  });
});

describe('with the right token', () => {
  beforeAll(async () => {
    resetDbForTests();
    await signIn();
    await setWorkerToken(TOKEN);
  });

  it('registers, and loads the whole problem list page by page', async () => {
    await registerWithWorker();
    expect(await ensureProblemsSynced(true)).toBe(1201);
    expect((await searchProblems('1201'))[0]).toMatchObject({ slug: 'made-up-problem-1201' });
    expect(await ensureCompanyTagsSynced(['Acme'], true)).toBe(3);
  });

  it('syncs new solves once, with the right day, topics and result', async () => {
    await fake('/set', {
      percentiles: { 1001: 95.5, 1002: 40 },
      // Newest first, as LeetCode sends them. One was late in the evening, here.
      recent: [solve(1003, 'not-in-the-list', at(-1, 23, 50)), solve(1002, 'made-up-problem-2', at(-1, 12, 0)), solve(1001, 'made-up-problem-1', at(-2, 12, 0))],
    });
    await cron(POLL);
    expect(await syncFromWorker(true)).toMatchObject({ pulled: 3, inserted: 3 });
    const rows = Object.fromEntries((await getAllAttempts()).map((a) => [a.problem_slug, a]));
    const today = localDateString();
    expect(rows['made-up-problem-1']).toMatchObject({ result: 'optimal', difficulty: 'Easy', tags: ['Graph'], date: addDays(today, -2), source: 'auto' });
    expect(rows['made-up-problem-2']).toMatchObject({ result: 'solved', difficulty: 'Medium', tags: ['Array'], date: addDays(today, -1) });
    expect(rows['not-in-the-list']).toMatchObject({ result: 'solved', difficulty: 'Medium', tags: [], date: addDays(today, -1) });

    // Acknowledged, so the queue is empty, and another poll adds nothing.
    await cron(POLL);
    expect(await callWorker('/sync-pull')).toEqual({ attempts: [], count: 0 });
    expect(await syncFromWorker(true)).toMatchObject({ pulled: 0, inserted: 0 });
  });

  it('keeps a solve once when its acknowledgement is lost', async () => {
    const { recent } = { recent: [solve(1004, 'made-up-problem-4', at(-1, 13, 0)), solve(1003, 'not-in-the-list', at(-1, 23, 50))] };
    await fake('/set', { recent });
    await cron(POLL);
    global.fetch = ((url: string, init: RequestInit) => (url.endsWith('/sync-ack') ? Promise.reject(new TypeError('offline')) : realFetch(url, init))) as typeof fetch;
    expect(await syncFromWorker(true)).toMatchObject({ pulled: 1, inserted: 1 });
    global.fetch = realFetch;
    expect(await syncFromWorker(true)).toMatchObject({ pulled: 1, inserted: 0 });
    expect(await callWorker('/sync-pull')).toMatchObject({ count: 0 });
    expect((await getAllAttempts()).filter((a) => a.leetcode_submission_id === '1004')).toHaveLength(1);
  });

  it('backs up, restores on a new phone, and never replaces that backup by itself', async () => {
    await saveStory({ ...EMPTY_STORY, title: 'Größe 🔥 “quotes” \\ and\nlines', themes: ['ownership'] });
    expect(await backupNow()).toMatchObject({ ok: true, saved_at: expect.any(String) });
    const before = await getAllAttempts();

    // A new phone with one attempt of its own.
    resetDbForTests();
    await signIn();
    await recordAttempt({ problem_slug: 'only-here', tags: [], difficulty: 'Easy', result: 'solved', time_spent_sec: 60, hints_used: 0, date: localDateString() });
    await maybeAutoBackup();
    // And a solve that synced after the backup was made. The Worker has already dropped it.
    await fake('/set', { recent: [solve(1005, 'made-up-problem-5', at(0, 0, 1)), solve(1004, 'made-up-problem-4', at(-1, 13, 0))] });
    await cron(POLL);
    expect(await syncFromWorker(true)).toMatchObject({ inserted: 1 });

    expect(await restoreFromBackup()).toMatchObject({ ok: true, found: true, counts: { Attempt: before.length, Story: 1 } });
    const after = (await getAllAttempts()).map((a) => a.problem_slug).sort();
    expect(after).toEqual([...before.map((a) => a.problem_slug), 'made-up-problem-5'].sort());
    expect((await getStories())[0]).toMatchObject({ title: 'Größe 🔥 “quotes” \\ and\nlines', themes: ['ownership'] });
  });

  it('says so when there is no backup for this account', async () => {
    await setConfig({ leetcode_username: 'someone-else' });
    expect(await restoreFromBackup()).toMatchObject({ ok: false, found: false });
    await setConfig({ leetcode_username: USER });
  });

  it('answers "not set up" for Claude features, without calling Claude', async () => {
    await expect(askHint('Why?', '', [])).rejects.toMatchObject({ status: 503, reason: 'not-configured' });
    expect((await seen()).refused).toEqual([]);
  });
});

describe('the streak reminder', () => {
  const reminders = async () => (await seen()).pushes.filter((p) => p.title.startsWith('Keep your streak'));
  beforeAll(async () => {
    await fake('/set', { recent: [] });
    await setConfig({ push_token: 'ExponentPushToken[made-up]', notif_time: '19:00' });
    await registerWithWorker();
  });

  it('comes once, after the time that was set, on a day with nothing done', async () => {
    await cron(REMINDER, at(1, 18, 59));
    expect(await reminders()).toEqual([]);
    await cron(REMINDER, at(1, 19, 14));
    await cron(REMINDER, at(1, 19, 29));
    await cron(POLL, at(1, 21, 0));
    expect(await reminders()).toEqual([expect.objectContaining({ to: 'ExponentPushToken[made-up]' })]);
  });

  it('stays quiet after a solve on LeetCode, and asks LeetCode only once', async () => {
    await fake('/set', { recent: [solve(1006, 'made-up-problem-6', at(2, 9, 0))] });
    const { polls } = await seen();
    await cron(REMINDER, at(2, 19, 14));
    await cron(REMINDER, at(2, 19, 29));
    expect(await reminders()).toHaveLength(1);
    expect((await seen()).polls).toBe(polls + 1);
  });

  it('stays quiet after a lesson in the app, and comes back the day after', async () => {
    await fake('/set', { recent: [] });
    const day = localDateString(at(3, 12, 0));
    await logActivity({ kind: 'lesson', ref_id: 'made-up', track: 'dsa', seconds: 300, date: day });
    expect(await reportStreakSafe(day)).toBe(true);
    expect(await reportStreakSafe(day)).toBe(false); // told once
    await cron(REMINDER, at(3, 19, 14));
    expect(await reminders()).toHaveLength(1);
    await cron(REMINDER, at(4, 19, 14));
    expect(await reminders()).toHaveLength(2);
  });

  it('never comes once the reminder is turned off', async () => {
    await setConfig({ notif_time: null });
    await registerWithWorker({ onlyIfChanged: true });
    await cron(REMINDER, at(5, 23, 59));
    expect(await reminders()).toHaveLength(2);
  });
});

describe('when LeetCode refuses', () => {
  const asks = async () => (await seen()).pushes.filter((p) => p.title.startsWith('Reconnect'));

  it('an expired cookie still syncs the solve, and asks for a new one once a day', async () => {
    await fake('/set', { cookieExpired: true, percentiles: { 1007: 99 }, recent: [solve(1007, 'made-up-problem-7', at(0, 0, 2))] });
    await cron(POLL);
    expect(await syncFromWorker(true)).toMatchObject({ inserted: 1 });
    expect((await getAllAttempts()).find((a) => a.leetcode_submission_id === '1007')).toMatchObject({ result: 'solved' });
    await fake('/set', { recent: [solve(1008, 'made-up-problem-8', at(0, 0, 3)), solve(1007, 'made-up-problem-7', at(0, 0, 2))] });
    await cron(POLL);
    expect(await asks()).toHaveLength(1);
    expect(await ensureCompanyTagsSynced(['Acme'], true)).toBe(3); // the list it had stays
  });

  it('a block page loses nothing: the next poll gets the solve', async () => {
    const recent = [solve(1009, 'made-up-problem-9', at(0, 0, 4)), solve(1008, 'made-up-problem-8', at(0, 0, 3))];
    await fake('/set', { cookieExpired: false, blocked: true, recent });
    await cron(POLL);
    await fake('/set', { blocked: false });
    await cron(POLL);
    await syncFromWorker(true);
    expect((await getAllAttempts()).filter((a) => ['1008', '1009'].includes(a.leetcode_submission_id ?? ''))).toHaveLength(2);
  });
});
