import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { at, call, makeEnv, mockNetwork, post, runCron } from './helpers';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-03-10T23:30:00Z')); // 19:30 in New York (EDT)
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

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
    expect(JSON.parse(kv.store.get('pending_attempts')!)).toEqual([rows[1]]);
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
    const pending = JSON.parse(kv.store.get('pending_attempts')!);
    expect(pending.map((p: { problem_slug: string; date: string; result: string }) => [p.problem_slug, p.date, p.result])).toEqual([
      ['late-night', '2026-03-09', 'optimal'],
      ['newest', '2026-03-10', 'optimal'],
    ]);
    await runCron(env);
    expect(JSON.parse(kv.store.get('pending_attempts')!)).toHaveLength(2);
  });
  it('classifies below 90, or unknown, as solved', async () => {
    const { env, kv } = makeEnv();
    kv.store.set('config', JSON.stringify(config));
    mockNetwork({ recent: recent.slice(0, 1), percentile: null });
    await runCron(env);
    expect(JSON.parse(kv.store.get('pending_attempts')!)[0].result).toBe('solved');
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
});

describe('routing', () => {
  it('answers health and 404s unknown paths', async () => {
    const { env } = makeEnv();
    expect((await call(env, '/health')).status).toBe(200);
    expect((await call(env, '/nope')).status).toBe(404);
  });
});
