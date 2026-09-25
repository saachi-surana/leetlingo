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
