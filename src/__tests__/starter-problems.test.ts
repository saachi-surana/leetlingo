import { canonicalTag, TOPICS } from '@/constants/topics';
import { starterProblems } from '@/content/starterProblems';
import { setConfig } from '@/db/config';
import { ensureProblemsSynced, getAllProblems, searchProblems } from '@/db/problems';
import { resetDbForTests } from '@/db/schema';
import { getDailyPicks } from '@/lib/picker';

jest.mock('expo-secure-store', () => ({ getItemAsync: async () => 'a-test-token-0123456789abc' }));
const realFetch = global.fetch;
beforeEach(() => resetDbForTests());
afterEach(() => {
  global.fetch = realFetch;
});

it('the bundled list is well formed and covers every topic', () => {
  const list = starterProblems();
  expect(list.length).toBeGreaterThan(140);
  expect(new Set(list.map((p) => p.titleSlug)).size).toBe(list.length);
  expect(new Set(list.map((p) => p.questionFrontendId)).size).toBe(list.length);
  for (const p of list) {
    expect(p.titleSlug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(p.topicTags.length).toBeGreaterThan(0);
    expect(p.topicTags.every(Boolean)).toBe(true);
  }
  const covered = new Set(list.flatMap((p) => p.topicTags));
  for (const t of TOPICS) expect(covered).toContain(canonicalTag(t));
  for (const [title, slug] of [['Implement Trie (Prefix Tree)', 'implement-trie-prefix-tree'], ['N-Queens', 'n-queens'], ['Two Sum II - Input Array Is Sorted', 'two-sum-ii-input-array-is-sorted'], ['3Sum', '3sum']])
    expect(list.find((p) => p.title === title)!.titleSlug).toBe(slug);
});

it('gives daily picks and search with no Worker', async () => {
  await setConfig({ problems_per_day: 3, skill_level: 'Intermediate' });
  expect(await getDailyPicks('2026-01-05')).toHaveLength(3);
  expect((await searchProblems('two sum'))[0].slug).toBe('two-sum');
});

it('is used when the Worker cannot be reached, and replaced once it can', async () => {
  await setConfig({ worker_url: 'https://w.test' });
  global.fetch = jest.fn(async () => {
    throw new TypeError('offline');
  }) as unknown as typeof fetch;
  await expect(ensureProblemsSynced(true)).rejects.toThrow();
  expect((await getAllProblems()).length).toBeGreaterThan(140);
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ problems: [{ titleSlug: 'only-one', title: 'Only One', difficulty: 'Easy' }] }) })) as unknown as typeof fetch;
  await ensureProblemsSynced(true);
  expect((await getAllProblems()).map((p) => p.slug)).toEqual(['only-one']);
});
