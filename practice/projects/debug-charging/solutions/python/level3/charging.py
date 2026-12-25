from dataclasses import dataclass

DAY = 24 * 60
NIGHT_BEGINS = 22 * 60
NIGHT_LENGTH = 8 * 60

DAY_CENTS = 4
NIGHT_CENTS = 2

FREE_MINUTES = 15
BLOCKING_CENTS = 10


@dataclass
class Visit:
    """From the plug going in to the plug coming out."""

    car: str
    start: int
    end: int


class Charging:
    """One charging station.

    Callers give all times in minutes since Monday 0:00 UTC. Prices depend on the local time.
    """

    def __init__(self, ahead_of_utc: int) -> None:
        self._ahead_of_utc = ahead_of_utc
        self._plugged_in: dict[str, int] = {}
        self._full_since: dict[str, int] = {}
        self._owed: dict[str, int] = {}
        self._visits: list[Visit] = []

    def plug_in(self, car: str, minute: int) -> bool:
        if car in self._plugged_in:
            return False
        self._plugged_in[car] = minute
        return True

    def full(self, car: str, minute: int) -> bool:
        if car not in self._plugged_in:
            return False
        self._full_since[car] = minute
        return True

    def unplug(self, car: str, minute: int) -> int | None:
        if car not in self._plugged_in:
            return None
        start = self._plugged_in.pop(car)
        self._visits.append(Visit(car, start, minute))

        stopped = self._full_since.pop(car, minute)
        cents = charging_cents(start + self._ahead_of_utc, stopped + self._ahead_of_utc)
        cents += blocking_cents(stopped, minute)
        self._owed[car] = self.owes(car) + cents
        return cents

    def owes(self, car: str) -> int:
        return self._owed.get(car, 0)

    def minutes_on(self, day: int) -> int:
        """For the overview: how long cars were plugged in on this day."""
        midnight = day * DAY - self._ahead_of_utc  # in UTC, like the visits
        return sum(overlap(v.start, v.end, midnight, midnight + DAY) for v in self._visits)


def charging_cents(start: int, end: int) -> int:
    """Both times are local."""
    night = night_minutes(start, end)
    day = end - start - night
    return day * DAY_CENTS + night * NIGHT_CENTS


def night_minutes(start: int, end: int) -> int:
    # Begin with the evening before: its night reaches into the first day.
    first = (start // DAY - 1) * DAY + NIGHT_BEGINS
    return sum(overlap(start, end, evening, evening + NIGHT_LENGTH) for evening in range(first, end, DAY))


def blocking_cents(full: int, end: int) -> int:
    return sum(BLOCKING_CENTS for _ in range(full + FREE_MINUTES, end))


def overlap(start: int, end: int, other_start: int, other_end: int) -> int:
    """How many minutes two spans of time have in common."""
    return max(0, min(end, other_end) - max(start, other_start))
