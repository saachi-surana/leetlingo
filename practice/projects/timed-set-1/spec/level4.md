Return the number of pairs of days `i < j` whose temperatures differ by exactly `gap` degrees, in either direction. `gap` is 0 or more.

There are at most 100,000 days, and the answer fits in an int.

Example: `[1, 5, 3, 3]` with gap 2 gives 4: the 1 pairs with both 3s, and so does the 5.

```java
int countPairs(List<Integer> temps, int gap)
```

```python
def count_pairs(temps: list[int], gap: int) -> int
```
