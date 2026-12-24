from dataclasses import dataclass, field

@dataclass
class Client:
    limit: int
    window: int
    used: int = 0
    current: int = 0  # number of the window that "used" belongs to

    def remaining(self, time: int) -> int:
        if time // self.window != self.current:
            self.current = time // self.window
            self.used = 0
        return self.limit - self.used

class RateLimiter:
    def __init__(self) -> None:
        self.clients: dict[str, Client] = {}

    def configure(self, client: str, limit: int, window: int) -> None:
        self.clients[client] = Client(limit, window)

    def allow(self, time: int, client: str) -> bool:
        c = self.clients.get(client)
        if c is None or c.remaining(time) <= 0:
            return False
        c.used += 1
        return True

    def remaining(self, time: int, client: str) -> int | None:
        c = self.clients.get(client)
        return c.remaining(time) if c else None
