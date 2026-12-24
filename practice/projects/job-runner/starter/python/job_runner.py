class JobRunner:
    def __init__(self) -> None:
        pass

    def add(self, job: str, priority: int) -> bool:
        raise NotImplementedError

    def next(self) -> str | None:
        raise NotImplementedError

    def finish(self, job: str) -> bool:
        raise NotImplementedError

    def status(self, job: str) -> str | None:
        raise NotImplementedError
