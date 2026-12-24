class RateLimiter:
    def __init__(self) -> None:
        pass

    def configure(self, client: str, limit: int, window: int) -> None:
        raise NotImplementedError

    def allow(self, time: int, client: str) -> bool:
        raise NotImplementedError

    def remaining(self, time: int, client: str) -> int | None:
        raise NotImplementedError
