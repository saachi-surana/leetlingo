from dataclasses import dataclass, field

SIZES = ["small", "medium", "large"]

@dataclass
class Stay:
    plate: str
    size: int
    since: int

@dataclass
class Space:
    id: str
    size: int
    stay: Stay | None = None  # None when empty

class CarPark:
    def __init__(self) -> None:
        self.spaces: list[Space] = []  # smallest first, then by id
        self.by_plate: dict[str, Space] = {}
        self.rates: dict[str, int] = {}
        self.paid: dict[str, int] = {}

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
        options = [s for s in self.spaces if s.stay is None and s.size >= need]
        if not options:
            return None
        space = options[0]
        space.stay = Stay(plate, need, time)
        self.by_plate[plate] = space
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
        return fee

    def revenue(self) -> int:
        return sum(self.paid.values())

    def top_payers(self, n: int) -> list[str]:
        ranked = sorted((-cents, plate) for plate, cents in self.paid.items() if cents)
        return [f"{plate}:{-cents}" for cents, plate in ranked[:n]]
