Each string is a row of a grid, top row first. `#` is a block, `*` is a fixed ledge and `.` is empty. Let every block fall straight down until it lands on the floor, a ledge, or another block that has stopped. Return the grid afterwards.

The grid has 1 to 500 rows and columns.

Example: `["#.#", "*..", "..."]` gives `["#..", "*..", "..#"]`.

```java
List<String> settle(List<String> grid)
```

```python
def settle(grid: list[str]) -> list[str]
```
