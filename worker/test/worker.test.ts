import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { at, call, makeEnv, mockNetwork, post, runCron } from './helpers';
import type { Env } from '../src/leetcode';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-03-10T23:30:00Z')); // 19:30 in New York (EDT)
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Row = { leetcode_submission_id: string; problem_slug: string; date: string; result: string };
const pull = async (env: Env) => ((await (await call(env, '/sync-pull')).json()) as { attempts: Row[] }).attempts;
const ids = (rows: Row[]) => rows.map((r) => r.leetcode_submission_id);

const config = {
  leetcode_username: 'someone',
  push_token: 'ExponentPushToken[x]',
  target_companies: [],
  notif_time: '19:00',
  timezone: 'America/New_York',
};

describe('sync-pull and sync-ack', () => {
  const rows = ['1', '2', '3'].map((id) => ({ leetcode_submission_id: id, problem_slug: `p${id}` }));

  it('serves an empty queue', async () => {
    const { env } = makeEnv();
    expect(await (await call(env, '/sync-pull')).json()).toEqual({ attempts: [], count: 0 });
  });
  it('serves rows after ?since, or all when the id is unknown', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('pending_attempts', JSON.stringify(rows));
    expect(((await (await call(env, '/sync-pull?since=2')).json()) as { count: number }).count).toBe(1);
    expect(((await (await call(env, '/sync-pull?since=99')).json()) as { count: number }).count).toBe(3);
  });
  it('ack drops only the named rows and is safe to repeat', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('pending_attempts', JSON.stringify(rows));
    expect(await (await call(env, '/sync-ack', post({ ids: ['1', '3', 'nope'] }))).json()).toEqual({ ok: true, removed: 2 });
    expect(await (await call(env, '/sync-ack', post({ ids: ['1'] }))).json()).toEqual({ ok: true, removed: 0 });
    expect(await pull(env)).toEqual([rows[1]]);
    expect(kv.store.has('pending_attempts')).toBe(false); // moved to one key per row
  });
  it('serves old and new rows together, oldest first, across list pages', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('pending_attempts', JSON.stringify([{ leetcode_submission_id: '9' }, { leetcode_submission_id: '10' }]));
    for (const id of ['101', '99', '100']) kv.store.set(`pending:${id}`, JSON.stringify({ leetcode_submission_id: id }));
    expect(ids(await pull(env))).toEqual(['9', '10', '99', '100', '101']);
    await call(env, '/sync-ack', post({ ids: ['9', '100'] }));
    expect(ids(await pull(env))).toEqual(['10', '99', '101']);
  });
  it('an ack that overlaps the cron loses no new solve', async () => {
    // Let the whole cron run at each KV call the ack makes, one at a time.
    for (let step = 0; step < 12; step++) {
      const { env, kv } = makeEnv();
      kv.store.set('config', JSON.stringify(config));
      kv.store.set('last_seen_submission_id', '1');
      kv.store.set('pending_attempts', JSON.stringify([rows[0]]));
      mockNetwork({
        recent: [
          { id: '2', titleSlug: 'new', timestamp: at('2026-03-10T12:00:00Z') },
          { id: '1', titleSlug: 'old', timestamp: at('2026-03-09T12:00:00Z') },
        ],
      });
      let calls = 0;
      let running = false;
      for (const name of ['get', 'put', 'delete', 'list'] as const) {
        const original = (kv[name] as (...a: unknown[]) => Promise<unknown>).bind(kv);
        (kv as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => {
          const value = await original(...args);
          if (!running && calls++ === step) {
            running = true;
            await runCron(env);
            running = false;
          }
          return value;
        };
      }
      await call(env, '/sync-ack', post({ ids: ['1'] }));
      await runCron(env);
      expect(ids(await pull(env))).toEqual(['2']);
    }
  });
  it('rejects a GET, bad JSON, and ignores an empty list', async () => {
    const { env } = makeEnv();
    expect((await call(env, '/sync-ack')).status).toBe(405);
    expect((await call(env, '/sync-ack', post('{oops'))).status).toBe(400);
    expect(await (await call(env, '/sync-ack', post({ ids: [] }))).json()).toEqual({ ok: true, removed: 0 });
  });
});

describe('backup', () => {
  it('returns exactly what was stored', async () => {
    const { env } = makeEnv();
    expect(await (await call(env, '/backup?account=me')).json()).toMatchObject({ exists: false });
    const snapshot = { version: 1, attempts: [{ id: 'a' }] };
    expect((await call(env, '/backup?account=me', post(snapshot))).status).toBe(200);
    expect(await (await call(env, '/backup?account=ME')).json()).toMatchObject({ exists: true, snapshot: { snapshot } });
    expect(await (await call(env, '/backup?account=other')).json()).toMatchObject({ exists: false });
  });
  it('rejects bad JSON, oversized bodies and other methods', async () => {
    const { env } = makeEnv();
    expect((await call(env, '/backup', post('nope'))).status).toBe(400);
    expect((await call(env, '/backup', post(`"${'x'.repeat(20 * 1024 * 1024)}"`))).status).toBe(413);
    expect((await call(env, '/backup', { method: 'DELETE' })).status).toBe(405);
  });
});

describe('cron poll', () => {
  const recent = [
    { id: '12', titleSlug: 'newest', timestamp: at('2026-03-10T20:00:00Z') },
    { id: '11', titleSlug: 'late-night', timestamp: at('2026-03-10T03:30:00Z') },
    { id: '10', titleSlug: 'seen', timestamp: at('2026-03-09T12:00:00Z') },
  ];
  it('queues only unseen submissions, oldest first, dated in the user timezone', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify(config));
    kv.store.set('last_seen_submission_id', '10');
    mockNetwork({ recent, percentile: 95 });
    await runCron(env);
    expect((await pull(env)).map((p) => [p.problem_slug, p.date, p.result])).toEqual([
      ['late-night', '2026-03-09', 'optimal'],
      ['newest', '2026-03-10', 'optimal'],
    ]);
    await runCron(env);
    expect(await pull(env)).toHaveLength(2);
  });
  it('classifies below 90, or unknown, as solved', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify(config));
    mockNetwork({ recent: recent.slice(0, 1), percentile: null });
    await runCron(env);
    expect((await pull(env))[0].result).toBe('solved');
  });
});

describe('streak reminder', () => {
  const stale = [{ id: '10', titleSlug: 'seen', timestamp: at('2026-03-09T12:00:00Z') }];
  async function remind(over: Partial<typeof config>, recent = stale, runs = 1) {
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify({ ...config, ...over }));
    kv.store.set('last_seen_submission_id', recent[0].id);
    const { pushes } = mockNetwork({ recent });
    for (let i = 0; i < runs; i++) await runCron(env);
    return pushes;
  }
  it('sends once per local day after the reminder time', async () => {
    expect(await remind({}, stale, 3)).toHaveLength(1);
  });
  it('waits for the reminder time in the user timezone', async () => {
    expect(await remind({ notif_time: '20:00' })).toHaveLength(0);
  });
  it('stays quiet when a problem was solved today', async () => {
    expect(await remind({}, [{ id: '12', titleSlug: 'x', timestamp: at('2026-03-10T20:00:00Z') }])).toHaveLength(0);
  });
  it('stays quiet once the app reports that today counts, but not for yesterday', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify(config));
    kv.store.set('last_seen_submission_id', stale[0].id);
    const { pushes } = mockNetwork({ recent: stale });
    expect((await call(env, '/activity', post({ date: '2026-03-10' }))).status).toBe(200);
    await runCron(env);
    expect(pushes).toHaveLength(0);
    await call(env, '/activity', post({ date: '2026-03-09' }));
    await runCron(env);
    expect(pushes).toHaveLength(1);
    expect((await call(env, '/activity', post({ date: 'today' }))).status).toBe(400);
    expect((await call(env, '/activity', post('{'))).status).toBe(400);
  });
  it('does nothing without a push token or time', async () => {
    expect(await remind({ push_token: '' })).toHaveLength(0);
    expect(await remind({ notif_time: '' })).toHaveLength(0);
  });
  it('asks to reconnect when LeetCode rejects the session', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify(config));
    const { pushes } = mockNetwork({ authFail: true });
    await runCron(env);
    expect(pushes[0].title).toMatch(/Reconnect/);
  });

  const POLL = '0 */3 * * *';
  const REMIND = '14,29,44,59 * * * *';
  /** Run the crons over whole UTC days; returns the local time of every push. */
  async function simulate(notif_time: string, opts: { timezone?: string; days?: number; start?: number; crons?: string[] } = {}) {
    const { timezone = 'America/New_York', days = 3, start = Date.UTC(2026, 0, 10), crons = [POLL, REMIND] } = opts;
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify({ ...config, notif_time, timezone }));
    kv.store.set('last_seen_submission_id', '10');
    const { pushes, fetchMock } = mockNetwork({ recent: [{ id: '10', titleSlug: 'x', timestamp: at('2025-12-01T12:00:00Z') }] });
    const sent: string[] = [];
    for (let t = start; t < start + days * 86_400_000; t += 60_000) {
      const d = new Date(t);
      const due = [
        d.getUTCMinutes() === 0 && d.getUTCHours() % 3 === 0 && POLL,
        [14, 29, 44, 59].includes(d.getUTCMinutes()) && REMIND,
      ].filter((c): c is string => typeof c === 'string' && crons.includes(c));
      for (const cron of due) {
        vi.setSystemTime(t + 90_000); // crons may start late
        const before = pushes.length;
        await runCron(env, { cron, scheduledTime: t });
        if (pushes.length > before)
          sent.push(new Intl.DateTimeFormat('en-GB', { timeZone: timezone, day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t));
      }
    }
    return { sent, pushes, fetchMock };
  }
  it('fires once a day, within 15 minutes, at any time and in any season', async () => {
    for (const start of [Date.UTC(2026, 0, 10, 5), Date.UTC(2026, 6, 10, 5)])
      for (const [time, minute] of [['9:00', '09:14'], ['09:00', '09:14'], ['22:30', '22:44'], ['23:30', '23:44'], ['23:59', '23:59']]) {
        const { sent, pushes } = await simulate(time, { start });
        // The 72 hours start at 00:00 (winter) or 01:00 (summer) in New York.
        expect(sent).toEqual(['10', '11', '12'].map((day) => `${day}, ${minute}`));
        expect(pushes).toHaveLength(3);
      }
  });
  it('reaches the last minute of the day in a 45-minute time zone', async () => {
    const { sent } = await simulate('23:59', { timezone: 'Asia/Kathmandu' });
    expect(sent.map((s) => s.slice(-5))).toEqual(['23:59', '23:59', '23:59']);
  });
  it('still works with only the 3-hour cron, also for 9:00', async () => {
    const { sent } = await simulate('9:00', { crons: [POLL], start: Date.UTC(2026, 0, 10, 5) });
    expect(sent).toEqual(['10, 10:00', '11, 10:00', '12, 10:00']);
  });
  it('the reminder cron never polls for solves, and asks LeetCode once on a day with a solve', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify(config));
    const { fetchMock, pushes } = mockNetwork({ recent: [{ id: '12', titleSlug: 'x', timestamp: at('2026-03-10T20:00:00Z') }] });
    for (let i = 0; i < 4; i++) await runCron(env, { cron: REMIND });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(pushes).toHaveLength(0);
    expect(await pull(env)).toEqual([]);
    expect(kv.store.has('last_seen_submission_id')).toBe(false);
  });
  it('tries again after a push that Expo refused, then stops', async () => {
    const replies = [
      () => new Response('down', { status: 503 }),
      () => Response.json({ data: { status: 'error', message: 'nope' } }),
      () => Response.json({ data: { status: 'ok' } }),
    ];
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify(config));
    kv.store.set('last_seen_submission_id', '10');
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { pushes } = mockNetwork({ recent: stale, pushReply: () => replies[pushes.length - 1]() });
    await runCron(env, { cron: REMIND });
    await runCron(env, { cron: REMIND });
    expect(kv.store.has('nag_sent_on')).toBe(false);
    for (let i = 0; i < 3; i++) await runCron(env, { cron: REMIND });
    expect(pushes).toHaveLength(3);
    expect(kv.store.get('nag_sent_on')).toBe('2026-03-10');
    expect(errors).toHaveBeenCalledTimes(2);
    errors.mockRestore();
  });
});

describe('missing or expired cookie', () => {
  it.each([
    ['missing', { LEETCODE_SESSION: undefined }, false],
    ['expired', {}, true],
  ])('%s: queues solves as solved, reminds, and asks to reconnect once a day', async (_name, extra, cookieExpired) => {
    const { env, kv } = makeEnv(extra);
    kv.store.set('config', JSON.stringify(config));
    const recent: { id: string; titleSlug: string; timestamp: string }[] = [];
    const { pushes } = mockNetwork({ recent, percentile: 99, cookieExpired });
    // Two New York days, with a new solve before every poll of the first one.
    for (let h = 4; h < 52; h += 3) {
      vi.setSystemTime(Date.UTC(2026, 2, 10, h));
      if (h < 28) recent.unshift({ id: String(100 + h), titleSlug: `s${h}`, timestamp: String(Date.UTC(2026, 2, 10, h) / 1000 - 60) });
      await runCron(env);
    }
    const rows = await pull(env);
    expect(rows).toHaveLength(8);
    expect(rows.every((r) => r.result === 'solved')).toBe(true);
    // Solved on the first day, so only the second evening gets a reminder.
    expect(pushes.map((p) => p.title)).toEqual(['Reconnect your LeetCode session', 'Keep your streak alive 🔥']);
  });
  it('asks once a day, not once a run, while LeetCode refuses everything', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify(config));
    const { pushes } = mockNetwork({ authFail: true });
    for (let h = 4; h < 52; h += 3) {
      vi.setSystemTime(Date.UTC(2026, 2, 10, h));
      await runCron(env);
    }
    expect(pushes.map((p) => p.title)).toEqual(Array(2).fill('Reconnect your LeetCode session'));
  });
});

describe('routing', () => {
  it('answers health and 404s unknown paths', async () => {
    const { env } = makeEnv();
    expect((await call(env, '/health')).status).toBe(200);
    expect((await call(env, '/nope')).status).toBe(404);
  });
});

it('registering without a push token keeps the one that is stored; null clears it', async () => {
  const { env, kv } = makeEnv();
  const stored = () => JSON.parse(kv.store.get('config')!).push_token;
  await call(env, '/register', post({ leetcode_username: 'me', push_token: 'ExponentPushToken[a]' }));
  await call(env, '/register', post({ leetcode_username: 'me', notif_time: '18:00' }));
  expect(stored()).toBe('ExponentPushToken[a]');
  await call(env, '/register', post({ leetcode_username: 'me', push_token: null }));
  expect(stored()).toBeNull();
});
