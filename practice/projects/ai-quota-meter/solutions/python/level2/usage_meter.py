from dataclasses import dataclass, field

FREE = 600
STANDARD = 6000  # minutes at the standard price, after the free ones

def cost(minutes: int) -> int:
    paid = max(0, minutes - FREE)
    return min(paid, STANDARD) * 2 + max(0, paid - STANDARD)

@dataclass
class Customer:
    running: dict[str, int] = field(default_factory=dict)  # machine -> start time
    used: dict[str, int] = field(default_factory=dict)  # machine -> minutes of finished runs
    budget: int | None = None
    stopped_at: int | None = None  # when the budget last stopped the machines

    def minutes_at(self, time: int) -> int:
        return sum(self.used.values()) + sum(time - started for started in self.running.values())

    def stop(self, time: int, machine: str) -> int:
        length = time - self.running.pop(machine)
        self.used[machine] = self.used.get(machine, 0) + length
        return length

    def stop_all(self, time: int) -> None:
        for machine in list(self.running):
            self.stop(time, machine)
        self.stopped_at = time

    def runs_out_at(self, time: int) -> int | None:
        """The last minute at which the bill is within the budget."""
        if self.budget is None or not self.running:
            return None
        while cost(self.minutes_at(time + 1)) <= self.budget:
            time += 1
        return time

class UsageMeter:
    """Measures machine usage and calculates bills."""

    def __init__(self) -> None:
        self.customers: dict[str, Customer] = {}

    def _customer(self, time: int, name: str) -> Customer:
        c = self.customers.setdefault(name, Customer())
        # Look from the latest start, when the customer was surely within the budget.
        limit = c.runs_out_at(max(c.running.values(), default=0))
        if limit is not None and limit < time:
            c.stop_all(limit)
        return c

    def start(self, time: int, customer: str, machine: str) -> bool:
        c = self._customer(time, customer)
        if c.budget is not None and cost(c.minutes_at(time) + 1) > c.budget:
            return False
        if machine in c.running:
            return False
        c.running[machine] = time
        return True

    def stop(self, time: int, customer: str, machine: str) -> int | None:
        c = self._customer(time, customer)
        return c.stop(time, machine) if machine in c.running else None

    def minutes(self, time: int, customer: str) -> int:
        return self._customer(time, customer).minutes_at(time)

    def bill(self, time: int, customer: str) -> int:
        return cost(self.minutes(time, customer))

    def set_budget(self, time: int, customer: str, cents: int) -> None:
        c = self._customer(time, customer)
        c.budget = cents
        # A budget below the current bill stops everything now, not in the past.
        if cost(c.minutes_at(time)) > cents:
            c.stop_all(time)

    def runs_out_at(self, time: int, customer: str) -> int | None:
        c = self._customer(time, customer)
        return c.runs_out_at(time) if c.running else c.stopped_at

    def top_machines(self, time: int, customer: str, n: int) -> list[str]:
        c = self._customer(time, customer)
        totals = dict(c.used)
        for machine, started in c.running.items():
            totals[machine] = totals.get(machine, 0) + time - started
        ranked = sorted(totals.items(), key=lambda t: (-t[1], t[0]))
        return [f"{machine}:{minutes}" for machine, minutes in ranked[:n]]
