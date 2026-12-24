FREE_MINUTES = 600
STANDARD_MINUTES = 6000


class UsageMeter:
    """Measures machine usage and calculates bills."""

    def __init__(self) -> None:
        self.running: dict[str, int] = {}  # machine -> start time
        self.used: dict[str, int] = {}  # customer -> minutes

    def start(self, time: int, customer: str, machine: str) -> bool:
        if self.running.get(machine):
            return False
        self.running[machine] = time
        return True

    def stop(self, time: int, customer: str, machine: str) -> int | None:
        started = self.running.pop(machine, None)
        if not started:
            return None
        length = time - started
        self.used[customer] = self.used.get(customer, 0) + length
        return length

    def minutes(self, time: int, customer: str) -> int:
        """Total minutes used so far."""
        return self.used.get(customer, 0)

    def bill(self, time: int, customer: str) -> int:
        """The first 600 minutes are free, then 2 cents, then 1 cent."""
        minutes = self.minutes(time, customer)
        if minutes < FREE_MINUTES:
            return 0
        if minutes < STANDARD_MINUTES:
            return (minutes - FREE_MINUTES) * 2
        return (STANDARD_MINUTES - FREE_MINUTES) * 2 + (minutes - STANDARD_MINUTES)
