from __future__ import annotations

from dataclasses import dataclass, field

@dataclass(eq=False)
class Use:
    """One allowed request."""

    time: int
    cost: int

@dataclass
class Limit:
    """A limit in units per window, fixed or sliding."""

    limit: int
    window: int
    sliding: bool
    uses: list[Use] = field(default_factory=list)  # oldest first

    def leaves(self, use: Use) -> int:
        """The time at which a use stops counting."""
        return use.time + self.window if self.sliding else (use.time // self.window + 1) * self.window

    def remaining(self, time: int) -> int:
        return self.limit - sum(u.cost for u in self.uses if self.leaves(u) > time)

    def opens_at(self, time: int, cost: int) -> int:
        """The first time from "time" on at which "cost" fits. Needs cost <= limit."""
        free = self.remaining(time)
        for use in self.uses:
            if free >= cost:
                break
            if self.leaves(use) > time:
                free += use.cost
                if free >= cost:
                    return self.leaves(use)
        return time

@dataclass
class Client:
    own: Limit

class RateLimiter:
    def __init__(self) -> None:
        self.clients: dict[str, Client] = {}
        self.refusals: dict[str, int] = {}

    def configure(self, client: str, limit: int, window: int) -> None:
        self._set_limit(client, Limit(limit, window, sliding=False))

    def configure_sliding(self, client: str, limit: int, window: int) -> None:
        self._set_limit(client, Limit(limit, window, sliding=True))

    def _set_limit(self, client: str, limit: Limit) -> None:
        self.clients[client] = Client(limit)

    def allow(self, time: int, client: str) -> bool:
        return self.allow_cost(time, client, 1)

    def remaining(self, time: int, client: str) -> int | None:
        c = self.clients.get(client)
        return c.own.remaining(time) if c else None

    def refused(self, client: str) -> int:
        return self.refusals.get(client, 0)

    def noisiest(self, n: int) -> list[str]:
        ranked = sorted(self.refusals.items(), key=lambda r: (-r[1], r[0]))
        return [f"{name}:{count}" for name, count in ranked[:n]]

    def busiest_window(self, client: str) -> int | None:
        c = self.clients.get(client)
        if c is None:
            return None
        totals: dict[int, int] = {}
        for use in c.own.uses:
            start = use.time // c.own.window * c.own.window
            totals[start] = totals.get(start, 0) + use.cost
        return min(totals, key=lambda start: (-totals[start], start), default=None)

    def allow_cost(self, time: int, client: str, cost: int) -> bool:
        c = self.clients.get(client)
        if c is None or c.own.remaining(time) < cost:
            self.refusals[client] = self.refusals.get(client, 0) + 1
            return False
        c.own.uses.append(Use(time, cost))
        return True

    def retry_after(self, time: int, client: str, cost: int) -> int | None:
        c = self.clients.get(client)
        if c is None or cost > c.own.limit:
            return None
        return c.own.opens_at(time, cost) - time
