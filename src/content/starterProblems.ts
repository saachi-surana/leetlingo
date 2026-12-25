// Well-known LeetCode problems, so picks and search work before a Worker has
// loaded the full list. Names and links only; the problems are on leetcode.com.
// Checked on 2026-12-24 against a public copy of the problem list, not against
// the live site: number|title|difficulty|topics.

const TAGS: Record<string, string> = {
  ar: 'Array', st: 'String', ht: 'Hash Table', tp: 'Two Pointers', sw: 'Sliding Window', bs: 'Binary Search', ll: 'Linked List', sk: 'Stack', qu: 'Queue',
  tr: 'Tree', bt: 'Binary Tree', gr: 'Graph', dp: 'Dynamic Programming', bk: 'Backtracking', ge: 'Greedy', df: 'Depth-First Search', bf: 'Breadth-First Search',
  re: 'Recursion', ma: 'Matrix', so: 'Sorting', ps: 'Prefix Sum', bi: 'Bit Manipulation', ti: 'Trie', hp: 'Heap (Priority Queue)', de: 'Design', mt: 'Math',
};
const LIST = `
1|Two Sum|E|ar ht
2|Add Two Numbers|M|ll mt re
3|Longest Substring Without Repeating Characters|M|ht st sw
5|Longest Palindromic Substring|M|tp st dp
11|Container With Most Water|M|ar tp ge
15|3Sum|M|ar tp so
17|Letter Combinations of a Phone Number|M|ht st bk
19|Remove Nth Node From End of List|M|ll tp
20|Valid Parentheses|E|st sk
21|Merge Two Sorted Lists|E|ll re
22|Generate Parentheses|M|st dp bk
23|Merge k Sorted Lists|H|ll hp
25|Reverse Nodes in k-Group|H|ll re
33|Search in Rotated Sorted Array|M|ar bs
34|Find First and Last Position of Element in Sorted Array|M|ar bs
36|Valid Sudoku|M|ar ht ma
39|Combination Sum|M|ar bk
42|Trapping Rain Water|H|ar tp dp sk
45|Jump Game II|M|ar dp ge
46|Permutations|M|ar bk
48|Rotate Image|M|ar mt ma
49|Group Anagrams|M|ar ht st so
51|N-Queens|H|ar bk
53|Maximum Subarray|M|ar dp
54|Spiral Matrix|M|ar ma
55|Jump Game|M|ar dp ge
56|Merge Intervals|M|ar so
57|Insert Interval|M|ar
62|Unique Paths|M|mt dp
70|Climbing Stairs|E|mt dp
72|Edit Distance|M|st dp
73|Set Matrix Zeroes|M|ar ht ma
74|Search a 2D Matrix|M|ar bs ma
75|Sort Colors|M|ar tp so
76|Minimum Window Substring|H|ht st sw
78|Subsets|M|ar bk bi
79|Word Search|M|ar st bk ma
84|Largest Rectangle in Histogram|H|ar sk
91|Decode Ways|M|st dp
94|Binary Tree Inorder Traversal|E|sk tr df bt
98|Validate Binary Search Tree|M|tr df bt
100|Same Tree|E|tr df bf bt
101|Symmetric Tree|E|tr df bf bt
102|Binary Tree Level Order Traversal|M|tr bf bt
104|Maximum Depth of Binary Tree|E|tr df bf bt
105|Construct Binary Tree from Preorder and Inorder Traversal|M|ar ht tr bt
110|Balanced Binary Tree|E|tr df bt
112|Path Sum|E|tr df bf bt
121|Best Time to Buy and Sell Stock|E|ar dp
124|Binary Tree Maximum Path Sum|H|dp tr df bt
125|Valid Palindrome|E|tp st
127|Word Ladder|H|ht st bf
128|Longest Consecutive Sequence|M|ar ht
130|Surrounded Regions|M|ar df bf ma
131|Palindrome Partitioning|M|st dp bk
133|Clone Graph|M|ht df bf gr
134|Gas Station|M|ar ge
136|Single Number|E|ar bi
138|Copy List with Random Pointer|M|ht ll
139|Word Break|M|ar ht st dp ti
141|Linked List Cycle|E|ht ll tp
143|Reorder List|M|ll tp sk re
146|LRU Cache|M|ht ll de
150|Evaluate Reverse Polish Notation|M|ar mt sk
152|Maximum Product Subarray|M|ar dp
153|Find Minimum in Rotated Sorted Array|M|ar bs
155|Min Stack|M|sk de
162|Find Peak Element|M|ar bs
167|Two Sum II - Input Array Is Sorted|M|ar tp bs
169|Majority Element|E|ar ht so
190|Reverse Bits|E|bi
191|Number of 1 Bits|E|bi
198|House Robber|M|ar dp
199|Binary Tree Right Side View|M|tr df bf bt
200|Number of Islands|M|ar df bf ma
206|Reverse Linked List|E|ll re
207|Course Schedule|M|df bf gr
208|Implement Trie (Prefix Tree)|M|ht st de ti
209|Minimum Size Subarray Sum|M|ar bs sw ps
210|Course Schedule II|M|df bf gr
211|Design Add and Search Words Data Structure|M|st df de ti
212|Word Search II|H|ar st bk ti ma
213|House Robber II|M|ar dp
215|Kth Largest Element in an Array|M|ar so hp
217|Contains Duplicate|E|ar ht so
221|Maximal Square|M|ar dp ma
226|Invert Binary Tree|E|tr df bf bt
230|Kth Smallest Element in a BST|M|tr df bt
232|Implement Queue using Stacks|E|sk qu de
234|Palindrome Linked List|E|ll tp sk re
235|Lowest Common Ancestor of a Binary Search Tree|M|tr df bt
236|Lowest Common Ancestor of a Binary Tree|M|tr df bt
238|Product of Array Except Self|M|ar ps
239|Sliding Window Maximum|H|ar qu sw hp
242|Valid Anagram|E|ht st so
268|Missing Number|E|ar ht mt bi
283|Move Zeroes|E|ar tp
287|Find the Duplicate Number|M|ar tp bs bi
295|Find Median from Data Stream|H|tp de hp
297|Serialize and Deserialize Binary Tree|H|st tr df bf de bt
300|Longest Increasing Subsequence|M|ar bs dp
303|Range Sum Query - Immutable|E|ar de ps
322|Coin Change|M|ar dp bf
329|Longest Increasing Path in a Matrix|H|ar dp df bf gr ma
338|Counting Bits|E|dp bi
344|Reverse String|E|tp st
347|Top K Frequent Elements|M|ar ht so hp
371|Sum of Two Integers|M|mt bi
373|Find K Pairs with Smallest Sums|M|ar hp
378|Kth Smallest Element in a Sorted Matrix|M|ar bs so hp ma
394|Decode String|M|st sk re
417|Pacific Atlantic Water Flow|M|ar df bf ma
424|Longest Repeating Character Replacement|M|ht st sw
435|Non-overlapping Intervals|M|ar dp ge so
438|Find All Anagrams in a String|M|ht st sw
452|Minimum Number of Arrows to Burst Balloons|M|ar ge so
494|Target Sum|M|ar dp bk
496|Next Greater Element I|E|ar ht sk
509|Fibonacci Number|E|mt dp re
518|Coin Change II|M|ar dp
525|Contiguous Array|M|ar ht ps
542|01 Matrix|M|ar dp bf ma
543|Diameter of Binary Tree|E|tr df bt
560|Subarray Sum Equals K|M|ar ht ps
567|Permutation in String|M|ht tp st sw
572|Subtree of Another Tree|E|tr df bt
621|Task Scheduler|M|ar ht ge so hp
647|Palindromic Substrings|M|tp st dp
648|Replace Words|M|ar ht st ti
677|Map Sum Pairs|M|ht st de ti
695|Max Area of Island|M|ar df bf ma
703|Kth Largest Element in a Stream|E|tr hp de
704|Binary Search|E|ar bs
739|Daily Temperatures|M|ar sk
743|Network Delay Time|M|df bf gr hp
763|Partition Labels|M|ht tp st ge
787|Cheapest Flights Within K Stops|M|dp df bf gr hp
846|Hand of Straights|M|ar ht ge so
853|Car Fleet|M|ar sk so
875|Koko Eating Bananas|M|ar bs
876|Middle of the Linked List|E|ll tp
933|Number of Recent Calls|E|de qu
973|K Closest Points to Origin|M|ar mt so hp
977|Squares of a Sorted Array|E|ar tp so
981|Time Based Key-Value Store|M|ht st bs de
994|Rotting Oranges|M|ar bf ma
1004|Max Consecutive Ones III|M|ar bs sw ps
1011|Capacity To Ship Packages Within D Days|M|ar bs
1046|Last Stone Weight|E|ar hp
1143|Longest Common Subsequence|M|st dp
1480|Running Sum of 1d Array|E|ar ps
1584|Min Cost to Connect All Points|M|ar gr`;

export type StarterProblem = { questionFrontendId: string; title: string; titleSlug: string; difficulty: string; topicTags: string[]; paidOnly: boolean };

export const titleSlug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-');

/** Parsed on demand, in the shape the Worker sends. */
export function starterProblems(): StarterProblem[] {
  return LIST.trim()
    .split('\n')
    .map((line) => {
      const [id, title, d, tags] = line.split('|');
      return {
        questionFrontendId: id,
        title,
        titleSlug: titleSlug(title),
        difficulty: { E: 'Easy', M: 'Medium', H: 'Hard' }[d] ?? 'Medium',
        topicTags: tags.split(' ').map((t) => TAGS[t]),
        paidOnly: false,
      };
    });
}
