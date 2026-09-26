// Static, hand-authored bank of concept-check questions (NOT coding problems).
// Each question probes a fundamental — complexity, which structure/pattern fits,
// base cases, common pitfalls — with a short explanation shown after answering.
//
// Topic names deliberately match LeetCode's topic-tag names ('Array',
// 'Hash Table', …) so a quiz answer nudges the SAME TopicWeakness score the
// daily picker reads (see src/lib/weakness.ts updateWeaknessForQuiz).

export const QUIZ_TOPICS = [
  'Array',
  'Hash Table',
  'Two Pointers',
  'Binary Search',
  'Dynamic Programming',
  'Graph',
  'Recursion',
] as const;

export type QuizTopic = (typeof QUIZ_TOPICS)[number];

export type QuizQuestion = {
  /** Stable id, unique across the whole bank (e.g. "array-1"). */
  id: string;
  topic: QuizTopic;
  prompt: string;
  /** 3–4 answer options. */
  options: string[];
  /** Index into `options` of the correct answer. */
  answer: number;
  /** Shown after the user answers, right or wrong. */
  explanation: string;
};

/** One-line blurb per topic for the Learn landing list. */
export const TOPIC_DESCRIPTIONS: Record<QuizTopic, string> = {
  Array: 'Indexing, contiguous memory, and the cost of inserts vs. lookups.',
  'Hash Table': 'Average vs. worst-case lookups, collisions, and when to reach for a map.',
  'Two Pointers': 'Opposite-end and fast/slow scans, and what they require of the input.',
  'Binary Search': 'Halving a sorted (or monotonic) search space in O(log n).',
  'Dynamic Programming': 'Overlapping subproblems, memoization vs. tabulation, base cases.',
  Graph: 'BFS vs. DFS, shortest paths, and adjacency-list trade-offs.',
  Recursion: 'Base cases, the call stack, and when recursion is the natural fit.',
};

export const QUIZ_BANK: QuizQuestion[] = [
  // -------------------------------------------------------------------------
  // Array
  // -------------------------------------------------------------------------
  {
    id: 'array-1',
    topic: 'Array',
    prompt: 'What is the time complexity of accessing an element by index in an array?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answer: 0,
    explanation:
      'Arrays store elements in contiguous memory, so the address of index i is computed directly (base + i × size). No traversal — constant time.',
  },
  {
    id: 'array-2',
    topic: 'Array',
    prompt: 'What is the cost of inserting an element at the FRONT of an array of n elements?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    answer: 2,
    explanation:
      'Every existing element must shift one slot to the right to make room, so front insertion is O(n). Appending to the end is O(1) amortized.',
  },
  {
    id: 'array-3',
    topic: 'Array',
    prompt: 'Why do arrays tend to outperform linked lists for sequential iteration?',
    options: [
      'They use less total memory per element',
      'Contiguous memory gives better cache locality',
      'They never need to be resized',
      'They support O(1) front insertion',
    ],
    answer: 1,
    explanation:
      'Contiguous storage means adjacent elements sit together in memory, so the CPU cache prefetches them efficiently. Linked-list nodes scattered across the heap cause more cache misses.',
  },
  {
    id: 'array-4',
    topic: 'Array',
    prompt: 'Searching for a value in an UNSORTED array takes, in the worst case:',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answer: 2,
    explanation:
      'With no ordering to exploit you may have to check every element, so it is O(n). Sorting first would enable O(log n) binary search but costs O(n log n) up front.',
  },
  {
    id: 'array-5',
    topic: 'Array',
    prompt: 'Appending to a dynamic array (like a list/vector) is described as O(1) amortized because:',
    options: [
      'Resizing never actually happens in practice',
      'Occasional O(n) resizes are rare enough to average out to O(1) per append',
      'The array pre-allocates infinite space',
      'Appends are always exactly O(1) with no exceptions',
    ],
    answer: 1,
    explanation:
      'Most appends are O(1). When capacity is exceeded the array doubles and copies (O(n)), but doublings are exponentially spaced, so the average cost per append is constant.',
  },
  {
    id: 'array-6',
    topic: 'Array',
    prompt: 'What extra space does reversing an array IN PLACE require?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answer: 0,
    explanation:
      'Swapping elements from both ends toward the middle uses only a couple of index variables — constant extra space. Building a new reversed array would cost O(n).',
  },
  {
    id: 'array-7',
    topic: 'Array',
    prompt: 'A common off-by-one pitfall when iterating an array of length n is:',
    options: [
      'Starting the loop at index 0',
      'Accessing index n (one past the last valid index n−1)',
      'Using a for-loop instead of while',
      'Reading index 0 twice',
    ],
    answer: 1,
    explanation:
      'Valid indices are 0 to n−1. Looping while i <= n (instead of i < n) reads index n, which is out of bounds — a classic source of crashes.',
  },
  {
    id: 'array-8',
    topic: 'Array',
    prompt: 'Which scenario is the STRONGEST fit for a plain array over other structures?',
    options: [
      'Frequent insertion/removal at arbitrary positions',
      'Fast random access by index over a fixed-size collection',
      'Fast membership tests on unique keys',
      'Maintaining elements in sorted order under many inserts',
    ],
    answer: 1,
    explanation:
      'Arrays shine at O(1) index access on a stable-size collection. Middle inserts favor linked lists; membership favors hash sets; sorted-under-inserts favors trees/heaps.',
  },

  // -------------------------------------------------------------------------
  // Hash Table
  // -------------------------------------------------------------------------
  {
    id: 'hash-table-1',
    topic: 'Hash Table',
    prompt: 'What is the AVERAGE-case time to look up a key in a hash table?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    answer: 0,
    explanation:
      'A good hash function spreads keys evenly, so on average a lookup hits the right bucket directly — constant time.',
  },
  {
    id: 'hash-table-2',
    topic: 'Hash Table',
    prompt: 'What is the WORST-case lookup time in a hash table?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'It is impossible to be worse than O(1)'],
    answer: 2,
    explanation:
      'If every key hashes to the same bucket (pathological collisions), the bucket degrades to a linear scan of all n entries — O(n).',
  },
  {
    id: 'hash-table-3',
    topic: 'Hash Table',
    prompt: 'What is the primary job of a hash function?',
    options: [
      'To keep keys sorted',
      'To map a key to a bucket index',
      'To compress the stored values',
      'To encrypt the keys for security',
    ],
    answer: 1,
    explanation:
      'A hash function turns a key into an integer index into the bucket array. Good ones distribute keys uniformly to minimize collisions.',
  },
  {
    id: 'hash-table-4',
    topic: 'Hash Table',
    prompt: 'What is the fastest way to detect whether an array contains any duplicate values?',
    options: [
      'Sort it, then scan — O(n log n)',
      'Compare every pair — O(n²)',
      'Insert into a hash set, checking for repeats — O(n)',
      'Binary search for each element — O(n log n)',
    ],
    answer: 2,
    explanation:
      'A single pass adding each value to a hash set and checking membership first is O(n) time (O(n) extra space). Faster than sorting when space is available.',
  },
  {
    id: 'hash-table-5',
    topic: 'Hash Table',
    prompt: 'In the optimal Two Sum solution, what does the hash map store?',
    options: [
      'Every pair of indices already compared',
      'Each value seen so far, mapped to its index',
      'The array sorted by value',
      'A running total of all elements',
    ],
    answer: 1,
    explanation:
      'For each element you check whether (target − current) is already in the map. Storing value→index as you go turns an O(n²) scan into a single O(n) pass.',
  },
  {
    id: 'hash-table-6',
    topic: 'Hash Table',
    prompt: 'Which guarantee does a standard hash table NOT provide?',
    options: [
      'Average O(1) insertion',
      'Iteration in sorted key order',
      'Average O(1) lookup',
      'Average O(1) deletion',
    ],
    answer: 1,
    explanation:
      'Hash tables scatter keys by hash value, so iteration order is unspecified. Need sorted order? Use a balanced tree / sorted map (O(log n) ops).',
  },
  {
    id: 'hash-table-7',
    topic: 'Hash Table',
    prompt: 'As a hash table’s load factor (entries ÷ buckets) grows too high, the main effect is:',
    options: [
      'Lookups get faster',
      'More collisions, degrading operations toward O(n)',
      'Keys automatically become sorted',
      'Memory usage drops to zero',
    ],
    answer: 1,
    explanation:
      'A high load factor packs more keys per bucket, so chains grow and performance degrades. Implementations resize (rehash) past a threshold to keep the load factor low.',
  },
  {
    id: 'hash-table-8',
    topic: 'Hash Table',
    prompt: 'What is the space complexity of a hash set holding n distinct elements?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answer: 2,
    explanation:
      'Each element must be stored, so space grows linearly with the number of entries — O(n). That extra space is the trade-off for O(1) average lookups.',
  },

  // -------------------------------------------------------------------------
  // Two Pointers
  // -------------------------------------------------------------------------
  {
    id: 'two-pointers-1',
    topic: 'Two Pointers',
    prompt:
      'To find a pair summing to a target with pointers at both ends moving inward, the array must first be:',
    options: ['Reversed', 'Sorted', 'Deduplicated', 'Converted to a hash set'],
    answer: 1,
    explanation:
      'The opposite-ends technique relies on order: if the sum is too small you move the left pointer right; too big, move right pointer left. That logic only holds on a sorted array.',
  },
  {
    id: 'two-pointers-2',
    topic: 'Two Pointers',
    prompt:
      'Given a SORTED array, finding a pair that sums to a target with two pointers runs in:',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answer: 2,
    explanation:
      'Each step moves one pointer, and the two pointers only ever move toward each other, so the array is scanned once — O(n) time, O(1) extra space.',
  },
  {
    id: 'two-pointers-3',
    topic: 'Two Pointers',
    prompt:
      'Which technique detects a cycle in a linked list using O(1) extra space?',
    options: [
      'Store every visited node in a hash set',
      'Floyd’s fast/slow pointers (tortoise and hare)',
      'Sort the nodes by address',
      'Binary search over the node values',
    ],
    answer: 1,
    explanation:
      'A slow pointer moves one step and a fast pointer two; if they ever meet, there is a cycle. It uses only two pointers — O(1) space — versus O(n) for a visited-set approach.',
  },
  {
    id: 'two-pointers-4',
    topic: 'Two Pointers',
    prompt:
      'To remove duplicates in place from a SORTED array, the usual pattern is:',
    options: [
      'A slow write pointer and a fast read pointer',
      'Binary search for each duplicate',
      'A recursive divide-and-conquer split',
      'A hash map of counts',
    ],
    answer: 0,
    explanation:
      'The fast pointer scans ahead; when it finds a new value, the slow pointer advances and writes it. This compacts unique values to the front in O(n) time, O(1) space.',
  },
  {
    id: 'two-pointers-5',
    topic: 'Two Pointers',
    prompt: 'The typical EXTRA space used by a two-pointer scan is:',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answer: 0,
    explanation:
      'Two-pointer techniques work in place with a fixed number of index variables — constant extra space. That low overhead is a big part of their appeal.',
  },
  {
    id: 'two-pointers-6',
    topic: 'Two Pointers',
    prompt:
      'Merging two already-sorted arrays into one sorted array is most naturally done with:',
    options: [
      'A single pointer and binary search',
      'One pointer per input array, advancing the smaller',
      'A hash table of both arrays',
      'Recursion with memoization',
    ],
    answer: 1,
    explanation:
      'Keep a pointer in each array, compare the fronts, and copy the smaller while advancing its pointer. This is the merge step of merge sort — O(n + m).',
  },
  {
    id: 'two-pointers-7',
    topic: 'Two Pointers',
    prompt:
      'On an UNSORTED array, the opposite-ends two-pointer sum trick:',
    options: [
      'Works exactly the same',
      'Does not work — you need to sort first or use a hash map',
      'Becomes O(log n)',
      'Only fails on arrays with negative numbers',
    ],
    answer: 1,
    explanation:
      'Moving pointers based on whether the sum is too big or small assumes order. Without sorting, use a hash map for O(n) pair-sum instead.',
  },
  {
    id: 'two-pointers-8',
    topic: 'Two Pointers',
    prompt:
      'A sliding window is best described as which kind of two-pointer pattern?',
    options: [
      'Both pointers start at opposite ends',
      'Both pointers move in the same direction, bounding a contiguous range',
      'One pointer does binary search',
      'The pointers never move',
    ],
    answer: 1,
    explanation:
      'A window uses a left and right pointer moving the same way; the right expands the window and the left contracts it to maintain a constraint — ideal for subarray/substring problems.',
  },

  // -------------------------------------------------------------------------
  // Binary Search
  // -------------------------------------------------------------------------
  {
    id: 'binary-search-1',
    topic: 'Binary Search',
    prompt: 'The essential precondition for classic binary search is that the data is:',
    options: ['Unique', 'Sorted', 'Small', 'Stored in a hash table'],
    answer: 1,
    explanation:
      'Binary search discards half the range each step by comparing to the middle. That only works if the data is sorted (or otherwise monotonic).',
  },
  {
    id: 'binary-search-2',
    topic: 'Binary Search',
    prompt: 'Binary search on n sorted elements runs in:',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    answer: 1,
    explanation:
      'Each comparison halves the remaining search space, so it takes about log₂(n) steps — O(log n).',
  },
  {
    id: 'binary-search-3',
    topic: 'Binary Search',
    prompt: 'Why prefer mid = low + (high − low) / 2 over mid = (low + high) / 2?',
    options: [
      'It is faster',
      'It avoids integer overflow when low + high is large',
      'It returns a different midpoint',
      'It works on unsorted data',
    ],
    answer: 1,
    explanation:
      'In fixed-width integer languages, low + high can overflow. Computing the offset from low avoids that while giving the same midpoint.',
  },
  {
    id: 'binary-search-4',
    topic: 'Binary Search',
    prompt: 'The extra space used by ITERATIVE binary search is:',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answer: 0,
    explanation:
      'Iterative binary search keeps just low/high/mid variables — O(1). The recursive version uses O(log n) stack space for the call frames.',
  },
  {
    id: 'binary-search-5',
    topic: 'Binary Search',
    prompt:
      'To find the FIRST (leftmost) occurrence of a target that may repeat, after a match you should:',
    options: [
      'Return immediately',
      'Continue searching the LEFT half',
      'Continue searching the RIGHT half',
      'Restart from index 0',
    ],
    answer: 1,
    explanation:
      'A match is not necessarily the first. Record it and keep searching left (high = mid − 1) to find any earlier occurrence.',
  },
  {
    id: 'binary-search-6',
    topic: 'Binary Search',
    prompt:
      '"Binary search on the answer" (searching over a range of possible results) requires that:',
    options: [
      'The input array is already sorted',
      'A predicate is monotonic — once true it stays true (or vice versa)',
      'The answer is always an integer',
      'The range has fewer than 100 values',
    ],
    answer: 1,
    explanation:
      'You binary-search the answer space when a feasibility check flips exactly once from false to true (or true to false) across candidate answers — that monotonicity is what makes halving valid.',
  },
  {
    id: 'binary-search-7',
    topic: 'Binary Search',
    prompt: 'Running binary search on an UNSORTED array will:',
    options: [
      'Still always find the target',
      'Give correct results but slower',
      'Produce incorrect/unreliable results',
      'Automatically sort the array first',
    ],
    answer: 2,
    explanation:
      'Discarding a half assumes the target cannot be there — only valid when sorted. On unsorted data the elimination logic is wrong, so results are unreliable.',
  },
  {
    id: 'binary-search-8',
    topic: 'Binary Search',
    prompt: 'A frequent binary-search bug that causes an infinite loop is:',
    options: [
      'Using low <= high as the condition',
      'Failing to update low/high so the range never shrinks',
      'Computing mid every iteration',
      'Returning the index when found',
    ],
    answer: 1,
    explanation:
      'If a branch sets low = mid or high = mid without the ±1 (when appropriate), the range can stop shrinking and loop forever. Ensure each step strictly narrows [low, high].',
  },

  // -------------------------------------------------------------------------
  // Dynamic Programming
  // -------------------------------------------------------------------------
  {
    id: 'dynamic-programming-1',
    topic: 'Dynamic Programming',
    prompt: 'Which TWO properties signal that a problem is a good fit for DP?',
    options: [
      'Sorted input and unique elements',
      'Optimal substructure and overlapping subproblems',
      'Constant space and no recursion',
      'A single base case and no branching',
    ],
    answer: 1,
    explanation:
      'DP applies when an optimal solution is built from optimal sub-solutions (optimal substructure) and the same subproblems recur (overlapping subproblems) so caching pays off.',
  },
  {
    id: 'dynamic-programming-2',
    topic: 'Dynamic Programming',
    prompt: 'Memoization is best described as:',
    options: [
      'Bottom-up table filling',
      'Top-down recursion that caches subproblem results',
      'Sorting subproblems before solving',
      'Removing recursion entirely',
    ],
    answer: 1,
    explanation:
      'Memoization keeps the natural recursive (top-down) structure but stores each subproblem’s result the first time it is computed, so repeats are O(1) lookups.',
  },
  {
    id: 'dynamic-programming-3',
    topic: 'Dynamic Programming',
    prompt: 'Tabulation refers to:',
    options: [
      'Top-down recursion with a cache',
      'Bottom-up iteration filling a table from base cases up',
      'Randomly sampling subproblems',
      'Using a hash table instead of an array',
    ],
    answer: 1,
    explanation:
      'Tabulation solves the smallest subproblems first and iteratively builds larger ones into a table — no recursion, and often better constant factors and no stack-depth risk.',
  },
  {
    id: 'dynamic-programming-4',
    topic: 'Dynamic Programming',
    prompt: 'The NAIVE recursive Fibonacci (no caching) has time complexity:',
    options: ['O(n)', 'O(n log n)', 'O(2ⁿ)', 'O(n²)'],
    answer: 2,
    explanation:
      'Each call spawns two more, re-computing the same values, giving exponential O(2ⁿ). Memoization collapses it to O(n) by computing each fib(k) once.',
  },
  {
    id: 'dynamic-programming-5',
    topic: 'Dynamic Programming',
    prompt: 'In DP, why does a correct base case matter so much?',
    options: [
      'It makes the code shorter',
      'It seeds the recurrence — wrong base values propagate errors through every state',
      'It is only needed for recursion, not tabulation',
      'It reduces the time complexity',
    ],
    answer: 1,
    explanation:
      'Every other state is derived from the base cases. If they are wrong or missing, the entire table/recursion is built on bad values (or never terminates).',
  },
  {
    id: 'dynamic-programming-6',
    topic: 'Dynamic Programming',
    prompt:
      'The classic 0/1 knapsack DP uses an O(n × W) table. Its space can often be reduced to:',
    options: [
      'O(1)',
      'O(W) using a single rolling row',
      'O(n²)',
      'It cannot be reduced',
    ],
    answer: 1,
    explanation:
      'Each row depends only on the previous row, so you can keep just one 1D array of size W and update it (iterating weights in the right direction) — O(W) space.',
  },
  {
    id: 'dynamic-programming-7',
    topic: 'Dynamic Programming',
    prompt: 'When subproblems DO NOT overlap, DP over plain recursion mainly gives you:',
    options: [
      'A large speedup from caching',
      'Little benefit — there is nothing to reuse (divide-and-conquer suffices)',
      'Lower space usage automatically',
      'Correctness it otherwise would not have',
    ],
    answer: 1,
    explanation:
      'Caching only helps when the same subproblem recurs. With no overlap (e.g. merge sort’s halves), memoization adds overhead without saving work — it is just divide-and-conquer.',
  },
  {
    id: 'dynamic-programming-8',
    topic: 'Dynamic Programming',
    prompt: 'The first step in designing a DP solution is usually to:',
    options: [
      'Pick between an array or a hash map',
      'Define the state and a recurrence relating it to smaller states',
      'Write the base case last',
      'Decide the programming language',
    ],
    answer: 1,
    explanation:
      'Nail down what a "state" represents and how it depends on smaller states (the recurrence); the table shape, base cases, and iteration order all follow from that.',
  },

  // -------------------------------------------------------------------------
  // Graph
  // -------------------------------------------------------------------------
  {
    id: 'graph-1',
    topic: 'Graph',
    prompt: 'Breadth-first search (BFS) explores a graph using which data structure?',
    options: ['A stack', 'A queue', 'A priority queue', 'A hash map'],
    answer: 1,
    explanation:
      'BFS visits nodes level by level, so it uses a FIFO queue: enqueue neighbors, dequeue in the order discovered.',
  },
  {
    id: 'graph-2',
    topic: 'Graph',
    prompt: 'Depth-first search (DFS) is naturally implemented with:',
    options: [
      'A queue',
      'A stack (or the call stack via recursion)',
      'A priority queue',
      'A sorted array',
    ],
    answer: 1,
    explanation:
      'DFS dives as deep as possible before backtracking, which matches LIFO behavior — an explicit stack, or recursion using the call stack.',
  },
  {
    id: 'graph-3',
    topic: 'Graph',
    prompt: 'To find the shortest path in an UNWEIGHTED graph, the right tool is:',
    options: ['DFS', 'BFS', "Dijkstra's algorithm", 'Topological sort'],
    answer: 1,
    explanation:
      'In an unweighted graph, BFS reaches every node in the fewest edges, so the first time it visits a node is via a shortest path. Dijkstra is overkill unless edges are weighted.',
  },
  {
    id: 'graph-4',
    topic: 'Graph',
    prompt: "Dijkstra's shortest-path algorithm requires that edge weights are:",
    options: [
      'All equal',
      'Non-negative',
      'Integers only',
      'Sorted in advance',
    ],
    answer: 1,
    explanation:
      'Dijkstra assumes that once a node is finalized, no cheaper path exists. A negative edge could later reduce a "finalized" distance, breaking it — use Bellman-Ford for negatives.',
  },
  {
    id: 'graph-5',
    topic: 'Graph',
    prompt: 'The space complexity of an adjacency LIST for a graph with V vertices and E edges is:',
    options: ['O(V)', 'O(E)', 'O(V + E)', 'O(V²)'],
    answer: 2,
    explanation:
      'You store every vertex plus a list entry per edge, giving O(V + E). An adjacency MATRIX is O(V²) regardless of edge count — wasteful for sparse graphs.',
  },
  {
    id: 'graph-6',
    topic: 'Graph',
    prompt: 'Topological sorting is defined only for which kind of graph?',
    options: [
      'Any undirected graph',
      'A directed acyclic graph (DAG)',
      'A fully connected graph',
      'A weighted graph',
    ],
    answer: 1,
    explanation:
      'A topological order requires directions (to know what comes before what) and no cycles (a cycle has no valid ordering). Hence: directed and acyclic — a DAG.',
  },
  {
    id: 'graph-7',
    topic: 'Graph',
    prompt: 'Both BFS and DFS over an adjacency list run in what time?',
    options: ['O(V)', 'O(V + E)', 'O(V²)', 'O(E log V)'],
    answer: 1,
    explanation:
      'Each vertex is visited once and each edge examined a constant number of times, so a full traversal is O(V + E).',
  },
  {
    id: 'graph-8',
    topic: 'Graph',
    prompt: 'When traversing a graph that may contain cycles, you MUST:',
    options: [
      'Sort the vertices first',
      'Track visited nodes to avoid infinite loops',
      'Use recursion, never a queue',
      'Convert it to a tree',
    ],
    answer: 1,
    explanation:
      'Without a visited set, a cycle sends the traversal round forever. Marking nodes visited ensures each is processed once.',
  },

  // -------------------------------------------------------------------------
  // Recursion
  // -------------------------------------------------------------------------
  {
    id: 'recursion-1',
    topic: 'Recursion',
    prompt: 'Every correct recursive function must have:',
    options: [
      'A loop inside it',
      'At least one base case that stops the recursion',
      'A return type of void',
      'Exactly one recursive call',
    ],
    answer: 1,
    explanation:
      'The base case is the terminating condition. Without one (or if it is never reached), the recursion never stops.',
  },
  {
    id: 'recursion-2',
    topic: 'Recursion',
    prompt: 'A recursion with no reachable base case typically causes:',
    options: [
      'A compile error',
      'A stack overflow',
      'An infinite-precision result',
      'Silent incorrect output only',
    ],
    answer: 1,
    explanation:
      'Each call adds a frame to the call stack; unbounded recursion exhausts stack memory and crashes with a stack overflow.',
  },
  {
    id: 'recursion-3',
    topic: 'Recursion',
    prompt: 'A recursion that reaches depth n uses how much call-stack space?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
    answer: 2,
    explanation:
      'Each pending call keeps a frame on the stack until it returns, so a depth of n means O(n) stack space — a hidden cost even when no explicit data structure is allocated.',
  },
  {
    id: 'recursion-4',
    topic: 'Recursion',
    prompt: 'A function is TAIL-recursive when:',
    options: [
      'It calls itself more than once',
      'The recursive call is the very last operation, with nothing left to do after',
      'It has no base case',
      'It returns a list',
    ],
    answer: 1,
    explanation:
      'In tail recursion the recursive call’s result is returned directly. Some languages/compilers optimize this into a loop (tail-call optimization), reusing one stack frame.',
  },
  {
    id: 'recursion-5',
    topic: 'Recursion',
    prompt: 'Which structure is MOST naturally traversed with recursion?',
    options: ['A flat array', 'A tree', 'A single integer', 'A hash set'],
    answer: 1,
    explanation:
      'Trees are recursively defined (a node with subtrees), so recursion mirrors their shape: process the node, then recurse on each child.',
  },
  {
    id: 'recursion-6',
    topic: 'Recursion',
    prompt: 'Any recursive algorithm can, in principle, be rewritten iteratively using:',
    options: [
      'A queue only',
      'An explicit stack to simulate the call stack',
      'A hash table',
      'Only if it is tail-recursive',
    ],
    answer: 1,
    explanation:
      'The call stack is itself a stack. Managing an explicit stack lets you convert any recursion to iteration — useful to avoid deep-recursion stack overflows.',
  },
  {
    id: 'recursion-7',
    topic: 'Recursion',
    prompt: 'Naive recursion becomes INEFFICIENT (exponential) specifically when it:',
    options: [
      'Has more than one base case',
      'Recomputes the same overlapping subproblems repeatedly',
      'Uses too little stack space',
      'Returns early',
    ],
    answer: 1,
    explanation:
      'Re-solving identical subproblems (as in naive Fibonacci) explodes the work exponentially. Adding memoization to cache those results is what makes it efficient.',
  },
  {
    id: 'recursion-8',
    topic: 'Recursion',
    prompt: 'In a recursive function, the step that moves toward the base case is called the:',
    options: [
      'Base case',
      'Recursive case (progress toward termination)',
      'Return statement',
      'Loop invariant',
    ],
    answer: 1,
    explanation:
      'The recursive case reduces the problem (e.g. n → n−1) so that repeated calls eventually hit the base case. Without progress, the base case is never reached.',
  },
];

/** All questions for one topic, in bank order. */
export function questionsForTopic(topic: QuizTopic): QuizQuestion[] {
  return QUIZ_BANK.filter((q) => q.topic === topic);
}

/** Fisher–Yates shuffle returning a new array (does not mutate input). */
function shuffled<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A quiz for one topic: up to `count` questions, order randomized each run. */
export function buildQuiz(
  topic: QuizTopic,
  count = 8,
  rng: () => number = Math.random,
): QuizQuestion[] {
  return shuffled(questionsForTopic(topic), rng).slice(0, count);
}
