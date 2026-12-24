from __future__ import annotations

from dataclasses import dataclass, field

@dataclass(eq=False)
class Job:
    id: str
    priority: int
    order: int
    status: str = "waiting"
    needs: set[Job] = field(default_factory=set)  # not yet done
    dependents: list[Job] = field(default_factory=list)
    due: int = 0  # the regular due time
    every: int = 0  # 0 for a job that runs once
    ran_once: bool = False
    start: int = 0  # when it may start: "due", or later for a retry
    retries: int = 0
    delay: int = 0
    failures: int = 0  # since the last finish or manual retry
    cancelled_by: Job | None = None
    log: list[str] = field(default_factory=list)

    def place(self) -> tuple[int, int]:
        return (-self.priority, self.order)

NOT_STARTED = ("waiting", "blocked", "scheduled")

class JobRunner:
    def __init__(self) -> None:
        self.jobs: dict[str, Job] = {}
        self.now = 0

    def add(self, job: str, priority: int) -> bool:
        return self._create(job, priority) is not None

    def _create(self, id: str, priority: int) -> Job | None:
        if id in self.jobs:
            return None
        self.jobs[id] = Job(id, priority, len(self.jobs))
        return self.jobs[id]

    def next(self) -> str | None:
        for j in self.jobs.values():
            self._refresh(j)
        best = min((j for j in self.jobs.values() if j.status == "waiting"), key=Job.place, default=None)
        if best is None:
            return None
        best.status = "running"
        best.log.append(f"{self.now}:start")
        return best.id

    def finish(self, job: str) -> bool:
        j = self.jobs.get(job)
        if j is None or j.status != "running":
            return False
        j.status = "done"
        j.log.append(f"{self.now}:finish")
        j.failures = 0
        j.ran_once = True
        for d in j.dependents:
            d.needs.discard(j)
            self._refresh(d)
        if j.every:
            j.due += max(1, (self.now - j.due) // j.every) * j.every
            j.status = "scheduled"
            j.start = j.due
            self._refresh(j)
        return True

    def status(self, job: str) -> str | None:
        j = self.jobs.get(job)
        if j is None:
            return None
        self._refresh(j)
        return j.status

    def _refresh(self, j: Job) -> None:
        """Settle a job that has not started: blocked, scheduled or waiting."""
        if j.status in NOT_STARTED:
            j.status = "blocked" if j.needs else "scheduled" if j.start > self.now else "waiting"

    def add_after(self, job: str, priority: int, needs: list[str]) -> bool:
        found = [self.jobs.get(n) for n in needs]
        if job in self.jobs or any(n is None or n.status in ("cancelled", "failed") for n in found):
            return False
        j = self._create(job, priority)
        for need in found:
            if not need.ran_once:
                j.needs.add(need)
                need.dependents.append(j)
        if j.needs:
            j.status = "blocked"
        return True

    def cancel(self, job: str) -> int:
        j = self.jobs.get(job)
        return self._cancel(j) if j else 0

    def _cancel(self, j: Job, cause: Job | None = None) -> int:
        """Cancel a job and all that need it. "cause" is the failed job, if any."""
        if j.status not in NOT_STARTED:
            return 0
        j.status = "cancelled"
        j.cancelled_by = cause
        return 1 + self._cancel_dependents(j, cause)

    def _cancel_dependents(self, j: Job, cause: Job | None) -> int:
        return sum(self._cancel(d, cause) for d in j.dependents if j in d.needs)

    def plan(self) -> list[str]:
        left = [j for j in self.jobs.values() if j.status in NOT_STARTED]
        pending = set(left)
        out = []
        while left:
            best = min((j for j in left if not j.needs & pending), key=Job.place)
            left.remove(best)
            pending.remove(best)
            out.append(best.id)
        return out

    def add_at(self, job: str, priority: int, start: int) -> bool:
        return self.add_every(job, priority, start, 0)

    def add_every(self, job: str, priority: int, start: int, every: int) -> bool:
        j = self._create(job, priority)
        if j is None:
            return False
        j.due, j.every = start, every
        j.start = start
        return True

    def next_at(self, time: int) -> str | None:
        self.now = time
        return self.next()

    def finish_at(self, time: int, job: str) -> bool:
        self.now = time
        return self.finish(job)

    def set_retries(self, job: str, times: int, delay: int) -> bool:
        j = self.jobs.get(job)
        if j is None:
            return False
        j.retries, j.delay = times, delay
        return True

    def fail(self, time: int, job: str) -> int | None:
        self.now = time
        j = self.jobs.get(job)
        if j is None or j.status != "running":
            return None
        j.log.append(f"{time}:fail")
        if j.failures < j.retries:
            j.start = time + j.delay * 2**j.failures
            j.failures += 1
            j.status = "scheduled"
            return j.start
        j.status = "failed"
        self._cancel_dependents(j, j)
        return None

    def retry(self, time: int, job: str) -> bool:
        self.now = time
        j = self.jobs.get(job)
        if j is None or j.status != "failed":
            return False
        j.status, j.start, j.failures = "waiting", time, 0
        for other in self.jobs.values():
            if other.cancelled_by is j:
                other.cancelled_by = None
                other.status = "blocked"
        return True

    def log(self, job: str) -> list[str]:
        j = self.jobs.get(job)
        return j.log if j else []
