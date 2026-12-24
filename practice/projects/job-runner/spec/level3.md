`time` is in seconds and never decreases between calls.

- `addAt` queues a job that may not start before `start`. Until then its status is `"scheduled"`. It returns false if the id was used before.
- `addEvery` queues a job that repeats: it may first start at `start`, and each time it finishes it becomes due again `every` seconds after it **was last due**, not after it finished. If that moment has already passed, it is due immediately, and missed runs are not made up: the next due time is the latest one that is not after the finish time. Its status goes back to `"scheduled"` or `"waiting"`, never `"done"`.
- `nextAt` is `next` at a given time.
- `finishAt` is `finish` at a given time.

Older methods act at the latest time seen so far, starting at 0. A job's place in line is still decided by when it was added. Jobs may need scheduled jobs; a job that needs a repeating job waits for its first finish only. `cancel` also works on scheduled jobs. `plan` ignores start times and lists a repeating job once.

```java
boolean addAt(String job, int priority, int start)
boolean addEvery(String job, int priority, int start, int every)
String nextAt(int time)
boolean finishAt(int time, String job)
```

```python
def add_at(self, job: str, priority: int, start: int) -> bool
def add_every(self, job: str, priority: int, start: int, every: int) -> bool
def next_at(self, time: int) -> str | None
def finish_at(self, time: int, job: str) -> bool
```
