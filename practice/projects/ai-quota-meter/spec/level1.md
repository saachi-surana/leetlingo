A cloud service bills customers for the hours their machines run. Time is in minutes since the start of the month, and never decreases between calls.

You start with a first draft written by an assistant. It compiles, reads well, and is wrong in several places. Use any assistant you like to repair and extend it. The tests are hidden, as in a real round: read the rules, find the cases yourself, and test before you trust.

- `start` records that a machine begins to run. It returns false if that machine is already running.
- `stop` ends the run and returns its length in minutes, or null if the machine is not running.
- `minutes` returns the total minutes a customer has used up to `time`, **including** machines that are still running.
- `bill` returns the cost in cents at `time`: the first 600 minutes of a customer are free, the next 6,000 cost 2 cents each, and all others 1 cent each. Minutes of all the customer's machines are added together first.

The same machine name can be used by different customers.

```java
boolean start(int time, String customer, String machine)
Integer stop(int time, String customer, String machine)
int minutes(int time, String customer)
int bill(int time, String customer)
```

```python
def start(self, time: int, customer: str, machine: str) -> bool
def stop(self, time: int, customer: str, machine: str) -> int | None
def minutes(self, time: int, customer: str) -> int
def bill(self, time: int, customer: str) -> int
```
