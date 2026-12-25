- `addAfter` queues a job that must wait until every job in `needs` is done. It returns false if the id was used before or any needed job is unknown. A job waiting for others has status `"blocked"`.
- `cancel` removes a waiting or blocked job, together with every job that needs it, directly or through others. It returns how many jobs were cancelled, or 0 if the job is not waiting or blocked. Their status becomes `"cancelled"`.
- `plan` lists the order in which `next` would hand out every waiting and blocked job if each one finished before the next was asked for. Jobs already running are assumed to finish first. It changes nothing.

A job that becomes unblocked keeps the place in line it got when it was added. A new job that needs a cancelled job is refused.

```java
boolean addAfter(String job, int priority, List<String> needs)
int cancel(String job)
List<String> plan()
```

```python
def add_after(self, job: str, priority: int, needs: list[str]) -> bool
def cancel(self, job: str) -> int
def plan(self) -> list[str]
```
