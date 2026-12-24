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

    def minutes_at(self, time: int) -> int:
        return sum(self.used.values()) + sum(time - started for started in self.running.values())

    def stop(self, time: int, machine: str) -> int:
        length = time - self.running.pop(machine)
        self.used[machine] = self.used.get(machine, 0) + length
        return length

class UsageMeter:
    """Measures machine usage and calculates bills."""

    def __init__(self) -> None:
        self.customers: dict[str, Customer] = {}

    def _customer(self, time: int, name: str) -> Customer:
        c = self.customers.setdefault(name, Customer())
        return c

    def start(self, time: int, customer: str, machine: str) -> bool:
        c = self._customer(time, customer)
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
