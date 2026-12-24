from dataclasses import dataclass, field

@dataclass
class Client:
    limit: int
    window: int
    used: int = 0
    current: int = 0  # number of the window that "used" belongs to
    allowed: dict[int, int] = field(default_factory=dict)  # window start -> requests

    def remaining(self, time: int) -> int:
        if time // self.window != self.current:
            self.current = time // self.window
            self.used = 0
        return self.limit - self.used

class RateLimiter:
    def __init__(self) -> None:
        self.clients: dict[str, Client] = {}
        self.refusals: dict[str, int] = {}

    def configure(self, client: str, limit: int, window: int) -> None:
        self.clients[client] = Client(limit, window)

    def allow(self, time: int, client: str) -> bool:
        c = self.clients.get(client)
        if c is None or c.remaining(time) <= 0:
            self.refusals[client] = self.refusals.get(client, 0) + 1
            return False
        c.used += 1
        start = time // c.window * c.window
        c.allowed[start] = c.allowed.get(start, 0) + 1
        return True

    def remaining(self, time: int, client: str) -> int | None:
        c = self.clients.get(client)
        return c.remaining(time) if c else None

    def refused(self, client: str) -> int:
        return self.refusals.get(client, 0)

    def noisiest(self, n: int) -> list[str]:
        ranked = sorted(self.refusals.items(), key=lambda r: (-r[1], r[0]))
        return [f"{name}:{count}" for name, count in ranked[:n]]

    def busiest_window(self, client: str) -> int | None:
        c = self.clients.get(client)
        if c is None:
            return None
        totals = c.allowed
        return min(totals, key=lambda start: (-totals[start], start), default=None)
