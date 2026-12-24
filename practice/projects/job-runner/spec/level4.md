- `setRetries` allows a job `times` retries. The first retry may start `delay` seconds after the failure, the second `2 * delay`, the third `4 * delay`, doubling each time. Jobs have no retries unless this is called. It returns false for an unknown job.
- `fail` reports that a running job failed at the given time. With a retry left, the job becomes `"scheduled"` for its retry and `fail` returns the time it may start again. With none left, its status becomes `"failed"`, every job that needs it, directly or through others, becomes `"cancelled"`, and `fail` returns null. It also returns null, and changes nothing, if the job is not running.
- `retry` gives a failed job another chance: it becomes waiting at once with all its retries restored, and the jobs that failure cancelled go back to being blocked. It returns false if the job has not failed.
- `log` lists everything that happened to a job as `"time:event"`, oldest first. The events are `start`, `finish` and `fail`.

A repeating job that finishes gets its retries back, and a retry does not move its regular due times. A failed repeating job that still has other finishes behind it does not cancel jobs it already released. Jobs cancelled by `cancel` stay cancelled. New jobs that need a failed job are refused.

```java
boolean setRetries(String job, int times, int delay)
Integer fail(int time, String job)
boolean retry(int time, String job)
List<String> log(String job)
```

```python
def set_retries(self, job: str, times: int, delay: int) -> bool
def fail(self, time: int, job: str) -> int | None
def retry(self, time: int, job: str) -> bool
def log(self, job: str) -> list[str]
```
