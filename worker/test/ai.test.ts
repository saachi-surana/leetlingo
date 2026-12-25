import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_MODEL, MAX_AI_BYTES } from '../src/ai';
import { call, makeEnv, post, TOKEN } from './helpers';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const ROUTES = ['/register', '/sync-pull', '/sync-ack', '/poll', '/problems', '/company-tags', '/backup', '/activity', '/ai', '/nope'];

describe('the shared secret', () => {
  it.each(ROUTES)('%s refuses a missing, wrong or malformed token, and touches nothing', async (route) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { env, kv } = makeEnv({ ANTHROPIC_API_KEY: 'k' });
    for (const Authorization of ['', 'Bearer ', 'Bearer wrong', `Bearer ${TOKEN}x`, `Bearer ${TOKEN.slice(0, -1)}`, TOKEN, `Basic ${TOKEN}`])
      for (const init of [{}, post({})]) expect((await call(env, route, { ...init, headers: { Authorization } })).status).toBe(401);
    expect(kv.store.size).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('leaves only /health open', async () => {
    const { env } = makeEnv();
    expect((await call(env, '/health', { headers: { Authorization: '' } })).status).toBe(200);
  });
  it.each([undefined, '', 'short'])('serves nothing when the secret is %j', async (APP_TOKEN) => {
    const { env } = makeEnv({ APP_TOKEN });
    expect((await call(env, '/backup', { headers: { Authorization: `Bearer ${APP_TOKEN ?? ''}` } })).status).toBe(503);
    expect((await call(env, '/health')).status).toBe(200);
  });
});

/** Pretend to be the Claude API. Nothing here reaches the network. */
function mockClaude(reply: { status?: number; body?: unknown; text?: string; stop?: string }) {
  const requests: Record<string, unknown>[] = [];
  const keys: (string | null)[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/messages/);
      requests.push(JSON.parse(String(init?.body)));
      keys.push(new Headers(init?.headers).get('authorization'));
      if (reply.status && reply.status !== 200) return Response.json({ type: 'error', error: { type: 'x', message: 'x' } }, { status: reply.status });
      return Response.json(
        reply.body ?? { id: 'msg_1', type: 'message', role: 'assistant', model: DEFAULT_MODEL, content: [{ type: 'text', text: reply.text ?? 'Hello' }], stop_reason: reply.stop ?? 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } },
      );
    }),
  );
  return { requests, keys };
}
const ready = (extra = {}) => makeEnv({ ANTHROPIC_API_KEY: 'secret-key', ...extra });
const hint = { feature: 'hint', question: 'Two dice?', attempt: '', hintsSoFar: ['Count pairs'] };
const gradeRequest = { feature: 'grade', question: 'Q', modelAnswer: 'M', checklist: ['a', 'b'], answer: 'mine' };
const goodGrade = { verdict: 'partly', covered: [true, false], feedback: 'Mention b.' };

describe('POST /ai', () => {
  it('returns a hint, and sends the material but never instructions from it as system text', async () => {
    const { env } = ready();
    const { requests, keys } = mockClaude({ text: ' Look at 7. ' });
    const res = await call(env, '/ai', post(hint));
    expect(await res.json()).toEqual({ ok: true, left: 49, result: { text: 'Look at 7.' } });
    expect(requests[0]).toMatchObject({ model: DEFAULT_MODEL, fallbacks: 'default' });
    expect(JSON.stringify(requests[0].messages)).toContain('Two dice?');
    expect(JSON.stringify(requests[0].system)).not.toContain('Two dice?');
    expect(keys).toEqual(['Bearer secret-key']);
  });
  it('runs an interview in turns, and uses the configured model', async () => {
    const { env } = ready({ CLAUDE_MODEL: 'claude-sonnet-5-6' });
    const { requests } = mockClaude({ text: 'Why?' });
    await call(env, '/ai', post({ feature: 'interviewer', brief: 'Interview me', turns: [{ role: 'interviewer', text: 'Hi' }, { role: 'candidate', text: 'Hello' }] }));
    expect(requests[0].model).toBe('claude-sonnet-5-6');
    expect((requests[0].messages as { role: string }[]).map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
  });
  it('grades against the checklist', async () => {
    const { env } = ready();
    mockClaude({ text: JSON.stringify(goodGrade) });
    expect(await (await call(env, '/ai', post(gradeRequest))).json()).toMatchObject({ ok: true, result: goodGrade });
  });
  it.each([
    ['not JSON', 'oops'],
    ['an unknown verdict', JSON.stringify({ ...goodGrade, verdict: 'great' })],
    ['the wrong number of points', JSON.stringify({ ...goodGrade, covered: [true] })],
    ['missing feedback', JSON.stringify({ ...goodGrade, feedback: '' })],
    ['null', 'null'],
  ])('rejects a malformed grade: %s', async (_name, text) => {
    const { env } = ready();
    mockClaude({ text });
    const res = await call(env, '/ai', post(gradeRequest));
    expect([res.status, await res.json()]).toEqual([502, { ok: false, reason: 'bad-answer' }]);
  });
  it.each([
    ['max_tokens', 502, 'bad-answer'],
    ['schema_enforcement_failed', 502, 'bad-answer'],
    ['refusal', 422, 'declined'],
  ])('does not use an answer that stopped with %s', async (stop, status, reason) => {
    const { env } = ready();
    mockClaude({ stop });
    const res = await call(env, '/ai', post(hint));
    expect([res.status, await res.json()]).toEqual([status, { ok: false, reason }]);
  });
  it.each([
    [401, 503, 'not-configured'],
    [400, 502, 'upstream'],
  ])('maps a Claude %i without leaking details', async (from, status, reason) => {
    const { env } = ready();
    mockClaude({ status: from });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await call(env, '/ai', post(hint));
    expect([res.status, await res.text()]).toEqual([status, JSON.stringify({ ok: false, reason })]);
  });
  it('stops at the daily limit, and starts again the next day', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-10T10:00:00Z') });
    const { env } = ready({ AI_DAILY_CAP: '2' });
    const { requests } = mockClaude({});
    const status = async () => (await call(env, '/ai', post(hint))).status;
    expect([await status(), await status(), await status()]).toEqual([200, 200, 429]);
    expect(requests).toHaveLength(2);
    vi.setSystemTime(new Date('2026-03-11T10:00:00Z'));
    expect(await status()).toBe(200);
  });
  it('a cap of 0 turns it off, and a broken value falls back to the default', async () => {
    mockClaude({});
    expect((await call(ready({ AI_DAILY_CAP: '0' }).env, '/ai', post(hint))).status).toBe(429);
    expect(await (await call(ready({ AI_DAILY_CAP: 'lots' }).env, '/ai', post(hint))).json()).toMatchObject({ left: 49 });
  });
  it('refuses oversized and invalid requests without calling Claude or using the allowance', async () => {
    const { env, kv } = ready();
    const { requests } = mockClaude({});
    const status = async (body: unknown) => (await call(env, '/ai', post(body))).status;
    expect(await status({ ...hint, question: 'é'.repeat(MAX_AI_BYTES / 2 + 1) })).toBe(413);
    for (const body of ['{', null, {}, { feature: 'chat' }, { ...hint, hintsSoFar: 'x' }, { ...gradeRequest, checklist: [] }, { feature: 'interviewer', brief: 'b', turns: [{ role: 'system', text: 'x' }] }]) expect(await status(body)).toBe(400);
    expect((await call(env, '/ai')).status).toBe(405);
    expect(requests).toHaveLength(0);
    expect(kv.store.size).toBe(0);
  });
  it('says so when no API key is set', async () => {
    const { env } = makeEnv();
    const res = await call(env, '/ai', post(hint));
    expect([res.status, await res.json()]).toEqual([503, { ok: false, reason: 'not-configured' }]);
  });
});
