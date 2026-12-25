from __future__ import annotations

from dataclasses import dataclass, field

@dataclass(eq=False)
class Use:
    """One allowed request."""

    time: int
    cost: int
    group: Limit | None = None  # the group limit it was also charged to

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
    group: str | None = None

class RateLimiter:
    def __init__(self) -> None:
        self.clients: dict[str, Client] = {}
        self.refusals: dict[str, int] = {}
        self.groups: dict[str, Limit] = {}

    def configure(self, client: str, limit: int, window: int) -> None:
        self._set_limit(client, Limit(limit, window, sliding=False))

    def configure_sliding(self, client: str, limit: int, window: int) -> None:
        self._set_limit(client, Limit(limit, window, sliding=True))

    def _set_limit(self, client: str, limit: Limit) -> None:
        old = self.clients.get(client)
        self.clients[client] = Client(limit, old.group if old else None)

    def allow(self, time: int, client: str) -> bool:
        return self.allow_cost(time, client, 1)

    def remaining(self, time: int, client: str) -> int | None:
        return min((limit.remaining(time) for limit in self._limits_of(client)), default=None)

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
        limits = self._limits_of(client)
        if not limits or any(limit.remaining(time) < cost for limit in limits):
            self.refusals[client] = self.refusals.get(client, 0) + 1
            return False
        use = Use(time, cost, limits[1] if len(limits) > 1 else None)
        for limit in limits:
            limit.uses.append(use)
        return True

    def retry_after(self, time: int, client: str, cost: int) -> int | None:
        limits = self._limits_of(client)
        if not limits or any(cost > limit.limit for limit in limits):
            return None
        # With nothing else sent, room only grows, so the later opening suits both.
        return max(limit.opens_at(time, cost) for limit in limits) - time

    def configure_group(self, group: str, limit: int, window: int) -> None:
        self.groups[group] = Limit(limit, window, sliding=True)

    def join(self, client: str, group: str) -> bool:
        if client not in self.clients or group not in self.groups:
            return False
        self.clients[client].group = group
        return True

    def refund(self, time: int, client: str) -> int:
        c = self.clients.get(client)
        if c is None or not c.own.uses or c.own.leaves(c.own.uses[-1]) <= time:
            return 0
        last = c.own.uses.pop()
        # The group may have been reconfigured since, which already dropped it.
        if last.group and last in last.group.uses:
            last.group.uses.remove(last)
        return last.cost

    def _limits_of(self, client: str) -> list[Limit]:
        """The client's own limit, then its group's. Empty if not configured."""
        c = self.clients.get(client)
        if c is None:
            return []
        return [c.own] if c.group is None else [c.own, self.groups[c.group]]
