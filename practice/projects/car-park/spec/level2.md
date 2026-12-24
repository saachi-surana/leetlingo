- `setRate` sets the price in cents per started hour for a **space** size. Until it is set, a size is free. A stay is charged at the rate in force when the vehicle leaves.
- `checkout` does what `leave` does but returns the fee in cents, or null if the vehicle is not parked. Every started hour is charged in full, and a stay of 0 minutes is free.
- `revenue` returns the total of all fees so far. `leave` also earns its fee, even though it does not return it.
- `topPayers` lists the `n` vehicles that have paid the most as `"plate:cents"`, most first, then by plate. Vehicles that have paid nothing are left out.

```java
void setRate(String size, int cents)
Integer checkout(int time, String plate)
int revenue()
List<String> topPayers(int n)
```

```python
def set_rate(self, size: str, cents: int) -> None
def checkout(self, time: int, plate: str) -> int | None
def revenue(self) -> int
def top_payers(self, n: int) -> list[str]
```
