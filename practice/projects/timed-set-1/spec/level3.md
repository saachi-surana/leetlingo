A wall is a grid of `rows` by `cols` cells, all color 0. Each stroke is `[kind, index, color]`: kind 0 paints a whole row, kind 1 a whole column, covering whatever was there. Strokes are applied in order.

Return how many cells have the given color at the end.

`rows` and `cols` are at most 500, and there are at most 100,000 strokes, so repainting every cell of every stroke is too slow.

Example: a 2 by 3 wall with strokes `[[0,0,5],[1,2,7]]` has 2 cells of color 5 left.

```java
int paintedCells(int rows, int cols, List<List<Integer>> strokes, int color)
```

```python
def painted_cells(rows: int, cols: int, strokes: list[list[int]], color: int) -> int
```
