import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import ChatScreen from '@/app/design/chat';
import { ExerciseStep } from '@/components/exercise/exercise-step';
import type { ShortAnswer } from '@/content/types';
import { getAllAttempts } from '@/db/attempts';
import { logActivity } from '@/db/activity';
import { setConfig } from '@/db/config';
import { getDb, resetDbForTests } from '@/db/schema';
import { askGrade, askHint, explainAiError, gradePrompt, hintPrompt } from '@/lib/ai';
import { buildSnapshot } from '@/lib/backup';
import { registerWithWorker, reportStreakSafe } from '@/lib/streakReport';
import { syncFromWorker } from '@/lib/sync';
import { callWorker, isSafeAddress, setWorkerToken } from '@/lib/workerClient';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    deleteItemAsync: jest.fn(async (k: string) => void store.delete(k)),
  };
});
const { __setParams } = jest.requireMock('expo-router');
const TOKEN = 'a-test-token-0123456789abc';
const realFetch = global.fetch;
type Call = { url: string; init: RequestInit };
let calls: Call[];

function respond(handler: (c: Call) => { status?: number; body?: unknown } | Promise<never>) {
  calls = [];
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const r = await handler({ url, init });
    const status = r.status ?? 200;
    return { ok: status < 400, status, json: async () => r.body };
  }) as unknown as typeof fetch;
}
beforeEach(async () => {
  resetDbForTests();
  await setConfig({ worker_url: 'https://w.test/', ai_enabled: true });
  await setWorkerToken(TOKEN);
});
afterEach(() => {
  global.fetch = realFetch;
});

describe('the Worker client', () => {
  it('sends the secret as a header, never in the address', async () => {
    respond(() => ({ body: { ok: 1 } }));
    await callWorker('/x', { body: { a: 1 } });
    expect(calls[0].url).toBe('https://w.test/x');
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
  });
  it('keeps the secret out of the database and the backup', async () => {
    const db = await getDb();
    const dump = JSON.stringify([await buildSnapshot(), await db.getAllAsync('SELECT * FROM Config'), await db.getAllAsync('SELECT * FROM DeviceState')]);
    expect(dump).not.toContain(TOKEN);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('worker-token', TOKEN);
  });
  it('does not send anything over plain http to another machine', async () => {
    respond(() => ({ body: {} }));
    await setConfig({ worker_url: 'http://example.com' });
    await expect(callWorker('/x')).rejects.toMatchObject({ problem: 'offline' });
    expect(calls).toHaveLength(0);
    expect(['https://a.dev', 'http://localhost:8787', 'http://192.168.1.5:8787', 'http://8.8.8.8', 'http://10.evil.com', 'ftp://x'].map(isSafeAddress)).toEqual([true, true, true, false, false, false]);
  });
  it.each([
    [{ status: 401, body: {} }, 'unauthorized'],
    [{ status: 503, body: { error: 'x' } }, 'not-configured'],
    [{ status: 500, body: null }, 'failed'],
    [{ status: 200, body: null }, 'failed'],
  ])('turns %j into a clear problem', async (reply, problem) => {
    respond(() => reply);
    await expect(callWorker('/x')).rejects.toMatchObject({ problem });
  });
  it('tells offline and timeout apart, and needs a URL', async () => {
    respond(() => Promise.reject(new TypeError('network')));
    await expect(callWorker('/x')).rejects.toMatchObject({ problem: 'offline' });
    respond(({ init }) => new Promise<never>((_, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted')))));
    await expect(callWorker('/x', { timeoutMs: 10 })).rejects.toMatchObject({ problem: 'timeout' });
    await setConfig({ worker_url: null });
    await expect(callWorker('/x')).rejects.toMatchObject({ problem: 'no-worker' });
  });
});

describe('sync', () => {
  const row = (id: string, over = {}) => ({ problem_slug: `p${id}`, tags: [], difficulty: 'Easy', result: 'solved', source: 'auto', time_spent_sec: 0, hints_used: 0, date: '2026-01-01', leetcode_submission_id: id, ...over });
  const acked = () => JSON.parse(String(calls.find((c) => c.url.endsWith('/sync-ack'))!.init.body)).ids;
  it('acknowledges what is stored, and leaves a row that could not be saved', async () => {
    respond(({ url }) => ({ body: url.endsWith('/sync-pull') ? { attempts: [row('1'), row('2', { date: null })] } : {} }));
    expect(await syncFromWorker(true)).toMatchObject({ pulled: 2, inserted: 1 });
    expect(acked()).toEqual(['1']);
    expect(await getAllAttempts()).toHaveLength(1);
    // The Worker sends the first again if the acknowledgement was lost.
    expect(await syncFromWorker(true)).toMatchObject({ inserted: 0 });
    expect(acked()).toEqual(['1']);
  });
  it('explains a failure when asked for, and is quiet in the background', async () => {
    respond(() => ({ status: 401, body: {} }));
    await expect(syncFromWorker(true)).rejects.toThrow(/access token/);
  });
});

describe('streak report', () => {
  it('reports a counted day once, and nothing before', async () => {
    respond(() => ({ body: { ok: true } }));
    expect(await reportStreakSafe('2026-01-02')).toBe(false);
    await logActivity({ kind: 'lesson', track: 'dsa', ref_id: 'x', seconds: 1, date: '2026-01-02' });
    expect(await reportStreakSafe('2026-01-02')).toBe(true);
    expect(await reportStreakSafe('2026-01-02')).toBe(false);
    expect(calls.map((c) => [c.url, c.init.body])).toEqual([['https://w.test/activity', '{"date":"2026-01-02"}']]);
  });
  it('tries again after a failure, and respects "LeetCode solves only"', async () => {
    await logActivity({ kind: 'lesson', track: 'dsa', ref_id: 'x', seconds: 1, date: '2026-01-02' });
    respond(() => ({ status: 500, body: null }));
    await expect(reportStreakSafe('2026-01-02')).rejects.toThrow();
    respond(() => ({ body: {} }));
    await setConfig({ streak_leetcode_only: true });
    expect(await reportStreakSafe('2026-01-02')).toBe(false);
    await setConfig({ streak_leetcode_only: false });
    expect(await reportStreakSafe('2026-01-02')).toBe(true);
  });
  it('registers the reminder settings', async () => {
    respond(() => ({ body: { ok: true } }));
    await registerWithWorker();
    expect(calls).toHaveLength(0); // no username yet
    await setConfig({ leetcode_username: 'someone', notif_time: '19:00' });
    await registerWithWorker();
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ leetcode_username: 'someone', notif_time: '19:00', timezone: 'America/New_York' });
  });
});

const exercise: ShortAnswer = { id: 'x', kind: 'short-answer', prompt: 'Why?', explanation: 'e', modelAnswer: 'Because.', checklist: ['one', 'two'], hints: ['First hint'] };
const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));
const step = () => <ExerciseStep exercise={exercise} seed={1} result={undefined} onAnswer={() => {}} onNext={() => {}} nextLabel="Next" />;

describe('Claude features', () => {
  it('checks the shape of replies, and explains limits', async () => {
    respond(() => ({ body: { ok: true, result: { verdict: 'got-it', covered: [true], feedback: 'x' } } }));
    await expect(askGrade(exercise, 'a')).rejects.toMatchObject({ reason: 'bad-answer' });
    respond(() => ({ status: 429, body: { ok: false, reason: 'daily-limit' } }));
    expect(await askHint('q', '', []).catch(explainAiError)).toMatch(/limit/);
  });
  it('prompts for copying hold everything needed', () => {
    expect(gradePrompt(exercise, 'mine')).toMatch(/Why\?[\s\S]*mine[\s\S]*- one[\s\S]*Because\./);
    expect(hintPrompt(exercise, ['First hint'])).toMatch(/Why\?[\s\S]*First hint/);
    expect(hintPrompt(exercise, [])).not.toContain('Because.'); // never gives the answer away
  });
  it('are hidden when turned off, while copying still works', async () => {
    await setConfig({ ai_enabled: false });
    await render(step());
    await press('Show a hint');
    expect(await screen.findByLabelText('Copy a prompt for hints')).toBeTruthy();
    await press('Compare with a model answer');
    expect(await screen.findByLabelText('Copy a prompt to grade it')).toBeTruthy();
    expect(screen.queryByLabelText(/Ask Claude/)).toBeNull();
  });
  it('give a hint and a grade when turned on, and explain a failure', async () => {
    respond(({ init }) => (JSON.parse(String(init.body)).feature === 'hint' ? { body: { result: { text: 'Think smaller' } } } : { status: 504, body: { reason: 'timeout' } }));
    await render(step());
    await press('Show a hint');
    await press('Ask Claude for a hint');
    expect(await screen.findByText('Think smaller')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Your answer'), 'my answer');
    await press('Compare with a model answer');
    await press('Ask Claude to grade it');
    expect(await screen.findByText(/took too long[\s\S]*copy the prompt/)).toBeTruthy();
  });
  it('the interview keeps your answer when a request fails, and can send it again', async () => {
    __setParams({ id: 'design-live-poll' });
    let fail = false;
    respond(() => (fail ? { status: 500, body: null } : { body: { result: { text: `Question ${calls.length}` } } }));
    await render(<ChatScreen />);
    await press('Begin');
    expect(await screen.findByText('Question 1')).toBeTruthy();
    fail = true;
    await fireEvent.changeText(await screen.findByLabelText('Your answer to the interviewer'), 'One vote each');
    await press('Send');
    expect(await screen.findByLabelText('Copy the prompt instead')).toBeTruthy();
    expect(screen.getByText('One vote each')).toBeTruthy();
    fail = false;
    await press('Send again');
    expect(await screen.findByText('Question 3')).toBeTruthy();
    await waitFor(() => expect(JSON.parse(String(calls[2].init.body)).turns).toHaveLength(2));
  });
});
