from __future__ import annotations

from dataclasses import dataclass, field

@dataclass(eq=False)
class Job:
    id: str
    priority: int
    order: int
    status: str = "waiting"

    def place(self) -> tuple[int, int]:
        return (-self.priority, self.order)

class JobRunner:
    def __init__(self) -> None:
        self.jobs: dict[str, Job] = {}

    def add(self, job: str, priority: int) -> bool:
        return self._create(job, priority) is not None

    def _create(self, id: str, priority: int) -> Job | None:
        if id in self.jobs:
            return None
        self.jobs[id] = Job(id, priority, len(self.jobs))
        return self.jobs[id]

    def next(self) -> str | None:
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
        return True

    def status(self, job: str) -> str | None:
        j = self.jobs.get(job)
        if j is None:
            return None
        return j.status
