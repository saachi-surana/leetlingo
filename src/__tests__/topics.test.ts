import { canonicalTag, canonicalTags, LEETCODE_TAGS, TOPICS, topicForTag } from '@/constants/topics';
import { candidateWeight, getDailyPicks } from '@/lib/picker';
import { setConfig } from '@/db/config';
import { getWeaknessMap, seedWeaknessFromTopics } from '@/lib/weakness';

describe('topic names', () => {
  it('round-trips every label through its LeetCode name', () => {
    for (const t of TOPICS) for (const name of LEETCODE_TAGS[t]) expect(topicForTag(name)).toBe(t);
  });
  it('maps the short labels that used to be lost', () => {
    expect(canonicalTags(['DP', 'DFS', 'BFS', 'Heap/PQ', 'Dynamic Programming'])).toEqual([
      'Dynamic Programming',
      'Depth-First Search',
      'Breadth-First Search',
      'Heap (Priority Queue)',
    ]);
  });
  it('passes unknown tags through', () => {
    expect(canonicalTag('Design')).toBe('Design');
    expect(topicForTag('Design')).toBeNull();
  });
  it('a "DP" weak spot from onboarding raises the weight of Dynamic Programming problems', async () => {
    await setConfig({ weak_topics: ['DP'] });
    await seedWeaknessFromTopics(['DP']);
    const map = await getWeaknessMap();
    const dp = { problem_slug: 'a', difficulty: 'Medium' as const, tags: ['Dynamic Programming'] };
    const arr = { problem_slug: 'b', difficulty: 'Medium' as const, tags: ['Array'] };
    expect(candidateWeight(dp, map)).toBeCloseTo(0.9);
    expect(candidateWeight(dp, map)).toBeGreaterThan(candidateWeight(arr, map));
    expect(await getDailyPicks([dp])).toHaveLength(1);
  });
});
