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
        return best.id

    def finish(self, job: str) -> bool:
        j = self.jobs.get(job)
        if j is None or j.status != "running":
            return False
        j.status = "done"
        j.ran_once = True
        for d in j.dependents:
            d.needs.discard(j)
            self._refresh(d)
        if j.every:
            j.due += max(1, (self.now - j.due) // j.every) * j.every
            j.status = "scheduled"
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
            j.status = "blocked" if j.needs else "scheduled" if j.due > self.now else "waiting"

    def add_after(self, job: str, priority: int, needs: list[str]) -> bool:
        found = [self.jobs.get(n) for n in needs]
        if job in self.jobs or any(n is None or n.status == "cancelled" for n in found):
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

    def _cancel(self, j: Job) -> int:
        if j.status not in NOT_STARTED:
            return 0
        j.status = "cancelled"
        return 1 + sum(self._cancel(d) for d in j.dependents if j in d.needs)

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
        return True

    def next_at(self, time: int) -> str | None:
        self.now = time
        return self.next()

    def finish_at(self, time: int, job: str) -> bool:
        self.now = time
        return self.finish(job)
