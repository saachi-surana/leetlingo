Shoppers should not lose items while they pay. `time` is in seconds and never decreases between calls.

- `reserve` sets units aside under an order id for `ttl` seconds and returns true. One order can reserve several SKUs, and reserving the same SKU again adds a separate reservation. It returns false for an unknown SKU or when too few units are **free**.
- `confirm` ships everything the order still has reserved and returns the number of units, or 0 if there is nothing.
- `cancel` releases everything the order still has reserved and returns the number of units released.
- `free` returns the units on the shelf that no live reservation holds, or null for an unknown SKU.

A reservation made at time `t` is live while `time < t + ttl`. Older methods act at the latest time seen, starting at 0. `ship` may only take free units. `count`, `lowStock` and `categoryTotals` still count reserved units, because they are still on the shelf. Confirmed units count for `bestSellers`.

```java
boolean reserve(int time, String order, String sku, int units, int ttl)
int confirm(int time, String order)
int cancel(int time, String order)
Integer free(int time, String sku)
```

```python
def reserve(self, time: int, order: str, sku: str, units: int, ttl: int) -> bool
def confirm(self, time: int, order: str) -> int
def cancel(self, time: int, order: str) -> int
def free(self, time: int, sku: str) -> int | None
```
