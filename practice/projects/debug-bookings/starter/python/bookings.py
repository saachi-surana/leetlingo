from dataclasses import dataclass


@dataclass
class Booking:
    start: int
    end: int
    who: str


class Bookings:
    """Meeting room bookings. Times are minutes since midnight."""

    def __init__(self) -> None:
        self._by_room: dict[str, list[Booking]] = {}
        # Kept up to date, because the statistics page asks for it often.
        self._minutes: dict[str, int] = {}

    def book(self, room: str, start: int, end: int, who: str) -> bool:
        if start >= end:
            return False
        bookings = self._by_room.setdefault(room, [])
        if any(self._overlaps(b, start, end) for b in bookings):
            return False
        bookings.append(Booking(start, end, who))
        self._minutes[who] = self._minutes.get(who, 0) + end - start
        return True

    @staticmethod
    def _overlaps(b: Booking, start: int, end: int) -> bool:
        starts_inside = b.start <= start <= b.end
        ends_inside = b.start <= end <= b.end
        return starts_inside or ends_inside

    def cancel(self, room: str, start: int) -> bool:
        bookings = self._by_room[room]
        for i, b in enumerate(bookings):
            if b.start == start:
                del bookings[i]
                return True
        return False

    def minutes_of(self, who: str) -> int:
        return self._minutes.get(who, 0)

    def schedule(self, room: str) -> list[str]:
        lines = [f"{self._clock(b.start)}-{self._clock(b.end)} {b.who}" for b in self._by_room.get(room, [])]
        return sorted(lines)

    @staticmethod
    def _clock(minute: int) -> str:
        return f"{minute // 60}:{minute % 60:02d}"
