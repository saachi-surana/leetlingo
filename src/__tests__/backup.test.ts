import { getAllAttempts } from '@/db/attempts';
import { setConfig } from '@/db/config';
import { getSkillStats } from '@/db/lessons';
import { getDb, resetDbForTests } from '@/db/schema';
import { applySnapshot, BACKUP_TABLES, backupNow, buildSnapshot, maybeAutoBackup, parseBackupFile, restoreFromBackup, upgradeSnapshot } from '@/lib/backup';

beforeEach(() => resetDbForTests());

/** One row in every backed-up table, built from the live schema. */
async function fill() {
  const db = await getDb();
  const fixed: Record<string, string> = { result: 'solved', status: 'completed', source: 'manual' };
  for (const t of BACKUP_TABLES) {
    const cols = await db.getAllAsync<{ name: string; type: string }>(`PRAGMA table_info(${t})`);
    const kinds: Record<string, string> = { ReviewItem: 'exercise' };
    const values = cols.map((c) => (c.name === 'kind' && kinds[t]) || fixed[c.name] || (c.type === 'TEXT' ? '[]' : 1));
    await db.runAsync(`INSERT INTO ${t} (${cols.map((c) => c.name)}) VALUES (${cols.map(() => '?')})`, ...values);
  }
}

const v1 = {
  version: 1,
  created_at: 'x',
  attempts: [
    { id: 'a', problem_slug: 'two-sum', tags: '["Array"]', difficulty: 'Easy', result: 'solved', source: 'auto', time_spent_sec: 1, hints_used: 0, date: '2026-01-01', leetcode_submission_id: '9' },
  ],
  quizAttempts: [{ id: 'q', topic: 'Binary Search', question_id: 'binary-search-2', correct: 0, date: '2026-01-02' }],
  topicWeakness: [{ tag: 'Array', score: 0.3, updated_at: 'x' }],
  resurfaceQueue: [],
};

it('round-trips every table through JSON', async () => {
  await fill();
  const before = JSON.parse(JSON.stringify(await buildSnapshot()));
  for (const t of BACKUP_TABLES) expect([t, before.tables[t].length]).toEqual([t, 1]);
  resetDbForTests();
  await applySnapshot(upgradeSnapshot(before)!);
  expect((await buildSnapshot()).tables).toEqual(before.tables);
});

it('backs up every table that holds user data', async () => {
  const db = await getDb();
  const all = (await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")).map((t) => t.name);
  const caches = ['Config', 'Problem', 'CompanyProblem', 'DailyPick', 'DeviceState'];
  expect(all.filter((t) => !caches.includes(t)).sort()).toEqual([...BACKUP_TABLES].sort());
});

it('restores a version 1 backup, turning quiz answers into exercise answers', async () => {
  await applySnapshot(upgradeSnapshot(v1)!);
  expect(await getAllAttempts()).toMatchObject([{ id: 'a', leetcode_submission_id: '9' }]);
  expect(await getSkillStats()).toMatchObject([{ skill: 'Binary Search', answered: 1, correct: 0 }]);
});

it('leaves local data alone when a restore fails half way', async () => {
  await fill();
  const bad = upgradeSnapshot({ ...v1, attempts: [{ ...v1.attempts[0], result: 'nonsense' }] })!;
  await expect(applySnapshot(bad)).rejects.toThrow();
  expect((await buildSnapshot()).tables.DrillResult).toHaveLength(1);
});

it('rejects junk', () => {
  expect(upgradeSnapshot(null)).toBeNull();
  expect(upgradeSnapshot({ version: 2 })).toBeNull();
  // Files that are not ours must not be able to wipe the phone.
  for (const text of ['', 'hello', '[]', '{}', '{"name":"other"}', '{"version":2,"tables":{"Other":[]}}']) expect(() => parseBackupFile(text)).toThrow(/not a LeetLingo backup/);
  expect(() => parseBackupFile('{"version":99,"tables":{}}')).toThrow(/newer/);
});

describe('over the network', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });
  const respond = (body: unknown, ok = true) => {
    global.fetch = jest.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body })) as unknown as typeof fetch;
  };
  it('does nothing without a Worker URL', async () => {
    expect(await backupNow()).toEqual({ ok: false, skipped: true });
    expect(await restoreFromBackup()).toMatchObject({ skipped: true });
  });
  it('a new phone never overwrites an existing backup by itself, but may start one', async () => {
    await setConfig({ worker_url: 'https://w/' });
    const posts = () => (global.fetch as jest.Mock).mock.calls.filter(([, init]) => init.method === 'POST').length;
    const later = jest.spyOn(Date, 'now');
    let now = 2_000_000_000_000;
    const autoBackup = async () => {
      later.mockReturnValue((now += 7 * 3600_000));
      await maybeAutoBackup();
    };
    respond({ exists: true });
    await autoBackup();
    expect(posts()).toBe(0);
    expect(await backupNow()).toMatchObject({ ok: false, error: expect.stringMatching(/nothing on this phone/) });
    await fill();
    await autoBackup();
    expect(posts()).toBe(0); // practiced a little, but has not restored yet
    respond({ exists: true, snapshot: { snapshot: v1 } });
    expect(await restoreFromBackup()).toMatchObject({ ok: true });
    await autoBackup();
    expect(posts()).toBe(1); // now it is the same data
    later.mockRestore();
  });
  it('a first backup starts by itself', async () => {
    await setConfig({ worker_url: 'https://w/' });
    await fill();
    respond({ exists: false });
    jest.spyOn(Date, 'now').mockReturnValue(3_000_000_000_000);
    await maybeAutoBackup();
    expect((global.fetch as jest.Mock).mock.calls.map(([, i]) => i.method)).toEqual(['GET', 'POST']);
    jest.restoreAllMocks();
  });
  it('restores what the Worker returns, and refuses a newer version', async () => {
    await setConfig({ worker_url: 'https://w/' });
    respond({ exists: true, snapshot: { snapshot: v1 } });
    expect(await restoreFromBackup()).toMatchObject({ ok: true, counts: { Attempt: 1, ExerciseAttempt: 1 } });
    respond({ exists: true, snapshot: { snapshot: { version: 99, tables: {} } } });
    expect(await restoreFromBackup()).toMatchObject({ ok: false, found: true, error: expect.stringMatching(/newer/) });
    respond({ exists: false });
    expect(await restoreFromBackup()).toMatchObject({ ok: false, found: false });
    respond({}, false);
    expect(await backupNow()).toMatchObject({ ok: false, error: expect.stringContaining('HTTP 500') });
  });
});
