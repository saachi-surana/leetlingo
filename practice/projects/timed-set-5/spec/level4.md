Each hour has a pay, which may be negative after costs. You must work exactly two shifts of `length` consecutive hours each, and they must not overlap. Return the most you can earn in total, or 0 if two shifts do not fit.

There are at most 200,000 hours, and totals fit in an int.

Example: `[4, 1, 9, 9, 1, 8]` with length 2 gives 27: hours 3 and 4 pay 18, and hours 5 and 6 pay 9.

```java
int bestTwoShifts(List<Integer> pay, int length)
```

```python
def best_two_shifts(pay: list[int], length: int) -> int
```
