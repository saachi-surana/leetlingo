A robot starts in the top-left cell facing right and cleans every cell it stands on. Follow the moves in order: `F` moves one cell forward, `L` and `R` turn it 90 degrees on the spot. If the cell ahead is a wall (`#`) or outside the grid, the robot stays put.

Return how many different cells it has cleaned. The starting cell is always open.

Example: grid `["..", ".#"]` with moves `"FRFRFF"` gives 2: it moves right, is blocked below, then goes back left.

```java
int cleaned(List<String> grid, String moves)
```

```python
def cleaned(grid: list[str], moves: str) -> int
```
