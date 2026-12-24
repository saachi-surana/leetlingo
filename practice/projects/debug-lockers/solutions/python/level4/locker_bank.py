from threading import Lock

SIZES = ["S", "M", "L"]  # from small to large


class LockerBank:
    """Knows which lockers are free. Both screens use it, so every method holds the lock."""

    def __init__(self, small: int, medium: int, large: int) -> None:
        self._lock = Lock()
        self._free: dict[str, set[int]] = {}
        self._sizes: dict[int, str] = {}
        first = 1
        for size, count in zip(SIZES, [small, medium, large]):
            self._free[size] = set(range(first, first + count))
            self._sizes.update((locker, size) for locker in self._free[size])
            first += count

    def take(self, parcel_size: str) -> int | None:
        """Finds the best free locker for a parcel of this size and takes it, in one step. None if there is none."""
        with self._lock:
            for size in SIZES[SIZES.index(parcel_size) :]:
                if self._free[size]:
                    locker = min(self._free[size])
                    self._free[size].remove(locker)
                    return locker
            return None

    def release(self, locker: int) -> None:
        """By the size of the locker: the parcel in it may have been smaller."""
        with self._lock:
            self._free[self._sizes[locker]].add(locker)

    def count_free(self, size: str) -> int:
        with self._lock:
            return len(self._free[size])
