from datetime import datetime

import deadlines
from doors import Doors
from helpers import Helpers
from locker_bank import LockerBank
from parcel import Parcel


class Station:
    """What the two screens and the office call."""

    def __init__(self, small: int, medium: int, large: int) -> None:
        self._bank = LockerBank(small, medium, large)
        self._doors = Doors()
        self._helpers = Helpers()
        self._parcels: dict[str, Parcel] = {}

    def drop_off(self, parcel: str, customer: str, size: str, time: str) -> int | None:
        if parcel in self._parcels:
            return None
        locker = self._bank.take(size)
        if locker is None:
            return None
        if not self._doors.open(locker):
            self._bank.release(locker, size)
            return None

        due = deadlines.due_date(datetime.fromisoformat(time))
        self._parcels[parcel] = Parcel(parcel, customer, size, locker, due, self._helpers.of(customer))
        return locker

    def pick_up(self, parcel: str, person: str, time: str) -> int | None:
        p = self._parcels.get(parcel)
        if p is None or not p.is_for(person):
            return None
        del self._parcels[parcel]
        self._bank.release(p.locker, p.size)
        return deadlines.fee(p.due, datetime.fromisoformat(time))

    def overdue(self, time: str) -> list[str]:
        """For the tour that removes parcels nobody has picked up."""
        now = datetime.fromisoformat(time)
        return sorted(p.id for p in self._parcels.values() if deadlines.days_late(p.due, now) > 0)

    def locker(self, parcel: str) -> int | None:
        p = self._parcels.get(parcel)
        return p.locker if p else None

    def free(self, size: str) -> int:
        return self._bank.count_free(size)

    def add_helper(self, customer: str, person: str) -> None:
        self._helpers.add(customer, person)

    def allow(self, parcel: str, person: str) -> bool:
        p = self._parcels.get(parcel)
        if p is None:
            return False
        p.helpers.append(person)
        return True

    def jam_next_door(self) -> None:
        self._doors.jam_next()

    def during_next_opening(self, parcel: str, customer: str, size: str, time: str) -> None:
        self._doors.during_next(lambda: self.drop_off(parcel, customer, size, time))
