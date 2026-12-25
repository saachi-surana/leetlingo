- `setBudget` sets a customer's budget in cents. When the bill **would go above** it, all the customer's machines stop at the last minute at which the bill was still within the budget. From then on, `start` returns false for that customer, until a higher budget allows at least one more minute. Setting a new budget never undoes a stop. If the bill is already above a budget when it is set, the machines stop at that moment.
- `runsOutAt` returns the time at which the machines would be stopped if nothing else changes, or null if that would never happen, because there is no budget or no running machine. If they have already been stopped by the budget, it returns the time of that stop.
- `topMachines` lists a customer's `n` machines with the most minutes as `"machine:minutes"`, most first, then by name.

Several machines running at once use several minutes per minute, so the budget may be reached between two minutes; stop at the earlier one. Older methods take budgets into account at the time they are called with.

```java
void setBudget(int time, String customer, int cents)
Integer runsOutAt(int time, String customer)
List<String> topMachines(int time, String customer, int n)
```

```python
def set_budget(self, time: int, customer: str, cents: int) -> None
def runs_out_at(self, time: int, customer: str) -> int | None
def top_machines(self, time: int, customer: str, n: int) -> list[str]
```
