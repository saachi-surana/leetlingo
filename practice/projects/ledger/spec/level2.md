- `topCategories` returns the `n` categories an account has spent the most on, as `"category:total"`. Order by total, highest first, then by category name. Return fewer than `n` if there are fewer, and an empty list for an unknown account. Only successful debits count.
- `mostActive` returns the ids of the `n` accounts with the most successful credits and debits combined. Order by count, highest first, then by id. Accounts with none are included, last.

```java
List<String> topCategories(String id, int n)
List<String> mostActive(int n)
```

```python
def top_categories(self, id: str, n: int) -> list[str]
def most_active(self, n: int) -> list[str]
```
