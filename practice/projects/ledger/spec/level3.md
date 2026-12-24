A hold sets money aside before it is spent, like a hotel deposit. Holds bring time into the ledger: `time` is in seconds and never decreases between calls.

- `placeHold` sets `amount` aside for `ttl` seconds and returns a hold id: `"h1"`, `"h2"` and so on, counting only successful holds across all accounts. It returns null if the account does not exist or its **available** money is less than `amount`.
- `capture` turns a live hold into a debit in the given category and returns the new balance. It returns null if the hold is unknown, already captured, or expired.
- `available` returns the balance minus live holds at that time, or null for an unknown account.

A hold placed at time `t` is live while `time < t + ttl`.

Existing methods keep their signatures. They act at the latest time seen so far, and `debit` may now only spend available money. `balance` still includes held money. A captured hold counts as a debit in both reports.

```java
String placeHold(int time, String id, int amount, int ttl)
Integer capture(int time, String holdId, String category)
Integer available(int time, String id)
```

```python
def place_hold(self, time: int, id: str, amount: int, ttl: int) -> str | None
def capture(self, time: int, hold_id: str, category: str) -> int | None
def available(self, time: int, id: str) -> int | None
```
