import { vi } from 'vitest';

import worker from '../src/index';
import type { Env } from '../src/leetcode';

/** In-memory stand-in for the Workers KV binding. */
export class FakeKV {
  store = new Map<string, string>();
  async get(key: string) {
    return this.store.get(key) ?? null;
  }
  async put(key: string, value: string) {
    this.store.set(key, value);
  }
  async delete(key: string) {
    this.store.delete(key);
  }
  /** Small pages, in text order like the real one, so that callers must follow the cursor. */
  async list({ prefix = '', cursor }: { prefix?: string; cursor?: string } = {}) {
    const names = [...this.store.keys()].filter((k) => k.startsWith(prefix)).sort();
    const start = Number(cursor ?? 0);
    const end = start + 2;
    const keys = names.slice(start, end).map((name) => ({ name }));
    return end < names.length ? { keys, list_complete: false, cursor: String(end) } : { keys, list_complete: true };
  }
}

export function makeEnv(extra: Partial<Env> = {}): { env: Env; kv: FakeKV } {
  const kv = new FakeKV();
  return {
    kv,
    env: { LEETLINGO_KV: kv as unknown as KVNamespace, LEETCODE_SESSION: 'test-cookie', APP_TOKEN: TOKEN, ...extra } as Env,
  };
}

/** A made-up secret for tests. */
export const TOKEN = 'test-token-0123456789abcdef';

/** Call a route with the right token, unless the request sets its own header. */
export function call(env: Env, path: string, init: RequestInit = {}): Promise<Response> {
  return worker.fetch(new Request(`https://worker.test${path}`, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, ...init.headers } }), env);
}

export const post = (body: unknown): RequestInit => ({
  method: 'POST',
  body: typeof body === 'string' ? body : JSON.stringify(body),
});

/** Run the cron handler and wait for everything it scheduled. */
export async function runCron(env: Env, event: Partial<ScheduledEvent> = {}): Promise<void> {
  const pending: Promise<unknown>[] = [];
  await worker.scheduled(event as ScheduledEvent, env, {
    waitUntil: (p: Promise<unknown>) => pending.push(p),
  } as unknown as ExecutionContext);
  await Promise.all(pending);
}

type Submission = { id: string; titleSlug: string; timestamp: string };

/** Fake LeetCode + Expo push. Returns the pushes that were sent. */
export function mockNetwork(opts: { recent?: Submission[]; percentile?: number | null; authFail?: boolean; cookieExpired?: boolean; pushReply?: () => Response }) {
  const pushes: { title: string; body: string }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = JSON.parse(String(init?.body ?? '{}'));
    if (url.includes('exp.host')) {
      pushes.push(body);
      return opts.pushReply?.() ?? Response.json({ data: { status: 'ok', id: 't' } });
    }
    if (opts.authFail) return new Response('no', { status: 403 });
    const q: string = body.query;
    if (q.includes('recentAcSubmissionList'))
      return Response.json({ data: { recentAcSubmissionList: (opts.recent ?? []).map((s) => ({ title: s.titleSlug, ...s })) } });
    if (q.includes('submissionDetails') && opts.cookieExpired) return new Response('no', { status: 403 });
    if (q.includes('submissionDetails'))
      return Response.json({ data: { submissionDetails: { runtimePercentile: opts.percentile ?? null } } });
    if (q.includes('questionMeta'))
      return Response.json({ data: { question: { difficulty: 'Medium', topicTags: [{ name: 'Array' }] } } });
    throw new Error(`unexpected query: ${q.slice(0, 60)}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return { pushes, fetchMock };
}

export const at = (iso: string) => String(Math.floor(new Date(iso).getTime() / 1000));
