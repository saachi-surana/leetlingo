Water covers every cell with height `level` or less. Count the islands that remain: groups of dry cells joined up, down, left or right.

The grid has 1 to 300 rows and columns, so deep recursion may overflow the stack.

Example: `[[5,1,5],[1,1,5],[5,1,1]]` at level 1 gives 3.

```java
int islands(List<List<Integer>> heights, int level)
```

```python
def islands(heights: list[list[int]], level: int) -> int
```
