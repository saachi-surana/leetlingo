from dataclasses import dataclass, field

SIZES = ["small", "medium", "large"]

@dataclass
class Stay:
    plate: str
    size: int
    since: int

@dataclass
class Booking:
    plate: str
    start: int
    end: int

@dataclass
class Space:
    id: str
    size: int
    stay: Stay | None = None  # None when empty
    bookings: list[Booking] = field(default_factory=list)

    def booking_at(self, time: int) -> Booking | None:
        return next((b for b in self.bookings if b.start <= time < b.end), None)

    def open_to(self, plate: str, time: int) -> bool:
        booking = self.booking_at(time)
        return self.stay is None and (booking is None or booking.plate == plate)

class CarPark:
    def __init__(self) -> None:
        self.spaces: list[Space] = []  # smallest first, then by id
        self.by_plate: dict[str, Space] = {}
        self.rates: dict[str, int] = {}
        self.paid: dict[str, int] = {}
        self.waiters: dict[str, str] = {}  # plate -> size, in order of arrival
        self.stays: dict[str, list[str]] = {}

    def add_space(self, id: str, size: str) -> bool:
        if any(s.id == id for s in self.spaces):
            return False
        self.spaces.append(Space(id, SIZES.index(size)))
        self.spaces.sort(key=lambda s: (s.size, s.id))
        return True

    def park(self, time: int, plate: str, size: str) -> str | None:
        if plate in self.by_plate:
            return None
        need = SIZES.index(size)
        options = [s for s in self.spaces if s.size >= need and s.open_to(plate, time)]
        if not options:
            return None
        # A space open to this vehicle despite a booking must be its own booking.
        space = next((s for s in options if s.booking_at(time)), options[0])
        space.stay = Stay(plate, need, time)
        self.by_plate[plate] = space
        self.stop_waiting(plate)
        return space.id

    def leave(self, time: int, plate: str) -> int | None:
        space = self.by_plate.get(plate)
        if space is None:
            return None
        minutes = time - space.stay.since
        self.checkout(time, plate)
        return minutes

    def find(self, plate: str) -> str | None:
        space = self.by_plate.get(plate)
        return space.id if space else None

    def set_rate(self, size: str, cents: int) -> None:
        self.rates[size] = cents

    def checkout(self, time: int, plate: str) -> int | None:
        space = self.by_plate.pop(plate, None)
        if space is None:
            return None
        minutes = time - space.stay.since
        fee = (minutes + 59) // 60 * self.rates.get(SIZES[space.size], 0)
        self.paid[plate] = self.paid.get(plate, 0) + fee
        space.stay = None
        self.stays.setdefault(plate, []).append(f"{space.id}:{minutes}")
        self._admit_waiting(time)
        return fee

    def revenue(self) -> int:
        return sum(self.paid.values())

    def top_payers(self, n: int) -> list[str]:
        ranked = sorted((-cents, plate) for plate, cents in self.paid.items() if cents)
        return [f"{plate}:{-cents}" for cents, plate in ranked[:n]]

    def book(self, time: int, plate: str, size: str, start: int, end: int) -> str | None:
        if end <= start or start < time:
            return None
        for space in self.spaces:
            clash = any(b.start < end and start < b.end for b in space.bookings)
            occupied = space.stay is not None and start <= time
            if space.size >= SIZES.index(size) and not clash and not occupied:
                space.bookings.append(Booking(plate, start, end))
                return space.id
        return None

    def cancel_booking(self, plate: str, start: int) -> bool:
        for space in self.spaces:
            for booking in space.bookings:
                if booking.plate == plate and booking.start == start:
                    space.bookings.remove(booking)
                    return True
        return False

    def free_spaces(self, time: int) -> int:
        return sum(s.stay is None and s.booking_at(time) is None for s in self.spaces)

    def park_or_wait(self, time: int, plate: str, size: str) -> str | None:
        space = self.park(time, plate, size)
        if space is None and plate not in self.by_plate:
            self.waiters.setdefault(plate, size)
        return space

    def waiting(self) -> list[str]:
        return list(self.waiters)

    def stop_waiting(self, plate: str) -> bool:
        return self.waiters.pop(plate, None) is not None

    def move_to(self, time: int, plate: str, space: str) -> bool:
        origin = self.by_plate.get(plate)
        target = next((s for s in self.spaces if s.id == space), None)
        if origin is None or target is None or target.size < origin.stay.size or not target.open_to(plate, time):
            return False
        target.stay, origin.stay = origin.stay, None
        self.by_plate[plate] = target
        self._admit_waiting(time)
        return True

    def visits(self, plate: str) -> list[str]:
        return self.stays.get(plate, [])

    def _admit_waiting(self, time: int) -> None:
        """Try everyone once, in order; park() takes the successful ones off the list."""
        for plate, size in list(self.waiters.items()):
            self.park(time, plate, size)
