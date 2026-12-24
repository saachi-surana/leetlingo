- `merge` moves everything about one SKU into another: units, shipped totals and live reservations. The old SKU stops being a product, and from then on **every** method treats its name as another name for the target. It returns false if either name is unknown or both already mean the same product. The target keeps its own category.
- `stocktake` sets the shelf count to what a person counted and returns the difference from the old count. If fewer units remain than are reserved, cancel whole reservations, newest first, until the rest fit. Reservations that came in through a merge count as newer than the target's own. It returns null for an unknown SKU.
- `history` returns every change to a product's shelf count as `"time:count"`, oldest first, keeping only the last count for each time. It includes receives, shipments, confirmations, stocktakes and merges, but not calls that left the count the same. For a merged product it is the history of the target. It returns an empty list for an unknown SKU.

`addProduct` returns false for a name that was merged away.

```java
boolean merge(int time, String from, String into)
Integer stocktake(int time, String sku, int counted)
List<String> history(String sku)
```

```python
def merge(self, time: int, from_: str, into: str) -> bool
def stocktake(self, time: int, sku: str, counted: int) -> int | None
def history(self, sku: str) -> list[str]
```
