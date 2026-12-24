A string describes days of work (`W`) and rest (`R`). Return the length of the longest stretch of consecutive days with exactly as many of one as of the other, or 0 if there is none.

The string has at most 200,000 characters.

Example: `"WWRWRRW"` is balanced over its first 6 days, and no longer stretch is, so the answer is 6.

```java
int longestBalanced(String days)
```

```python
def longest_balanced(days: str) -> int
```
