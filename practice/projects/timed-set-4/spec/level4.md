Return the length of the longest stretch of consecutive songs in which no song plays more than `limit` times. `limit` is at least 1.

There are at most 200,000 songs.

Example: `[1, 2, 1, 1, 3]` with limit 2 gives 4: `[2, 1, 1, 3]`.

```java
int longestFresh(List<Integer> songs, int limit)
```

```python
def longest_fresh(songs: list[int], limit: int) -> int
```
