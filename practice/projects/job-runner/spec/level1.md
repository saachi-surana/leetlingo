You are building the brain of a job runner: it decides which job goes next. It never runs anything itself; callers ask for a job, do the work, and report back.

- `add` queues a job with a priority. It returns false if a job with that id was ever added before.
- `next` hands out the waiting job with the highest priority and marks it running. Among equal priorities, the one added first goes first. It returns null when nothing is waiting.
- `finish` marks a running job done and returns true. It returns false if the job is not running.
- `status` returns `"waiting"`, `"running"` or `"done"`, or null for an unknown job.

```java
boolean add(String job, int priority)
String next()
boolean finish(String job)
String status(String job)
```

```python
def add(self, job: str, priority: int) -> bool
def next(self) -> str | None
def finish(self, job: str) -> bool
def status(self, job: str) -> str | None
```
