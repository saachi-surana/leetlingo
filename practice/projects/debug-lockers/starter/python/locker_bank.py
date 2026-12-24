from threading import Lock

SIZES = ["S", "M", "L"]  # from small to large


class LockerBank:
    """Knows which lockers are free. Both screens use it, so every method holds the lock."""

    def __init__(self, small: int, medium: int, large: int) -> None:
        self._lock = Lock()
        self._free: dict[str, set[int]] = {}
        first = 1
        for size, count in zip(SIZES, [small, medium, large]):
            self._free[size] = set(range(first, first + count))
            first += count

    def find(self, parcel_size: str) -> int | None:
        """The best free locker for a parcel of this size, or None."""
        with self._lock:
            for size in SIZES[SIZES.index(parcel_size) :]:
                if self._free[size]:
                    return min(self._free[size])
            return None

    def take(self, locker: int) -> None:
        with self._lock:
            for numbers in self._free.values():
                numbers.discard(locker)

    def release(self, locker: int, size: str) -> None:
        with self._lock:
            self._free[size].add(locker)

    def count_free(self, size: str) -> int:
        with self._lock:
            return len(self._free[size])
