A beam enters the top-left cell from the left, travelling right. In a cell with `/` or `N` it turns 90 degrees as if hitting a mirror; in a cell with `.` it goes straight on.

- `/` turns right-moving light up, up to right, left to down, and down to left.
- `N` stands for the opposite mirror: it turns right-moving light down, down to right, left to up, and up to left.

Return how many different cells the beam passes through before it leaves the grid. The grid has 1 to 500 rows and columns.

Example: `["..N", "...", "..N"]` gives 5: across the top, then down the right side and out.

```java
int litCells(List<String> grid)
```

```python
def lit_cells(grid: list[str]) -> int
```
