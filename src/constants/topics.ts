/**
 * Canonical fixed list of problem topic tags. Single source of truth for every
 * topic selector (onboarding weak-spots, attempt log) so tags stay a closed set
 * — no free-text typos like "areay" or "has table".
 */
export const TOPICS = [
  'Array',
  'String',
  'Hash Table',
  'Two Pointers',
  'Sliding Window',
  'Binary Search',
  'Linked List',
  'Stack',
  'Queue',
  'Tree',
  'Binary Tree',
  'Graph',
  'DP',
  'Backtracking',
  'Greedy',
  'DFS',
  'BFS',
  'Recursion',
  'Matrix',
  'Sorting',
  'Prefix Sum',
  'Bit Manipulation',
  'Trie',
  'Heap/PQ',
] as const;

export type Topic = (typeof TOPICS)[number];

/**
 * The one mapping from our short display labels to LeetCode's topic-tag names.
 * The first name is canonical: weakness scores are stored under it. Extra names
 * are aliases LeetCode has also used. Everything that compares or stores tags
 * must go through canonicalTag, or "DP" and "Dynamic Programming" drift apart.
 */
export const LEETCODE_TAGS: Record<Topic, readonly [string, ...string[]]> = {
  Array: ['Array'],
  String: ['String'],
  'Hash Table': ['Hash Table'],
  'Two Pointers': ['Two Pointers'],
  'Sliding Window': ['Sliding Window'],
  'Binary Search': ['Binary Search'],
  'Linked List': ['Linked List'],
  Stack: ['Stack'],
  Queue: ['Queue'],
  Tree: ['Tree'],
  'Binary Tree': ['Binary Tree'],
  Graph: ['Graph', 'Graph Theory'],
  DP: ['Dynamic Programming'],
  Backtracking: ['Backtracking'],
  Greedy: ['Greedy'],
  DFS: ['Depth-First Search'],
  BFS: ['Breadth-First Search'],
  Recursion: ['Recursion'],
  Matrix: ['Matrix'],
  Sorting: ['Sorting'],
  'Prefix Sum': ['Prefix Sum'],
  'Bit Manipulation': ['Bit Manipulation'],
  Trie: ['Trie'],
  'Heap/PQ': ['Heap (Priority Queue)'],
};

const TOPIC_BY_NAME = new Map<string, Topic>();
for (const topic of TOPICS) {
  TOPIC_BY_NAME.set(topic.toLowerCase(), topic);
  for (const name of LEETCODE_TAGS[topic]) TOPIC_BY_NAME.set(name.toLowerCase(), topic);
}

/** Our display label for a tag in either form, or null when we have none. */
export function topicForTag(tag: string): Topic | null {
  return TOPIC_BY_NAME.get(tag.trim().toLowerCase()) ?? null;
}

/** LeetCode's name for a tag in either form. Unknown tags pass through. */
export function canonicalTag(tag: string): string {
  const topic = topicForTag(tag);
  return topic ? LEETCODE_TAGS[topic][0] : tag.trim();
}

/** Canonical names with duplicates removed, order kept. */
export function canonicalTags(tags: readonly string[]): string[] {
  return [...new Set(tags.map(canonicalTag))];
}
