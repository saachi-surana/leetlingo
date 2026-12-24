Think of a rectangular grid as rings: the outer border is ring 0, the border of what is left inside is ring 1, and so on. Return the sum of each ring, from the outside in.

The grid has 1 to 300 rows and columns. The innermost ring may be a single cell, row or column.

Example: `[[1,2,3],[4,5,6],[7,8,9]]` gives `[40, 5]`.

```java
List<Integer> ringSums(List<List<Integer>> grid)
```

```python
def ring_sums(grid: list[list[int]]) -> list[int]
```
