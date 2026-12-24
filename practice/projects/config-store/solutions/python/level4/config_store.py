from dataclasses import dataclass
from math import inf
from copy import deepcopy

@dataclass
class Entry:
    value: str = ""
    reads: int = 0
    expires: float = inf

class ConfigStore:
    def __init__(self) -> None:
        self.entries: dict[str, Entry] = {}
        self.now = 0
        self.saved: list[dict[str, Entry]] = []  # innermost last

    def _find(self, key: str) -> Entry | None:
        """The live entry for a key."""
        entry = self.entries.get(key)
        if entry and entry.expires <= self.now:
            del self.entries[key]
            return None
        return entry

    def _peek(self, key: str) -> str | None:
        entry = self._find(key)
        return entry.value if entry else None

    def _set(self, key: str, value: str) -> Entry:
        """Set a value, keeping the reads of an existing key."""
        entry = self._find(key) or self.entries.setdefault(key, Entry())
        entry.value = value
        return entry

    def put(self, key: str, value: str) -> str | None:
        old = self._peek(key)
        self._set(key, value).expires = inf
        return old

    def get(self, key: str) -> str | None:
        entry = self._find(key)
        if entry is None:
            return None
        entry.reads += 1
        return entry.value

    def remove(self, key: str) -> bool:
        if self._find(key) is None:
            return False
        del self.entries[key]
        return True

    def increment(self, key: str, by: int) -> int | None:
        old = self._peek(key)
        old = "0" if old is None else old
        try:
            total = int(old) + by
        except ValueError:
            return None
        self._set(key, str(total))
        return total

    def keys(self, group: str) -> list[str]:
        return sorted(k for k in list(self.entries) if self._find(k) and self._in_group(k, group))

    def most_read(self, group: str, n: int) -> list[str]:
        read = [(-self.entries[k].reads, k) for k in self.keys(group) if self.entries[k].reads]
        return [f"{k}={-reads}" for reads, k in sorted(read)[:n]]

    def remove_group(self, group: str) -> int:
        doomed = self.keys(group)
        for key in doomed:
            del self.entries[key]
        return len(doomed)

    @staticmethod
    def _in_group(key: str, group: str) -> bool:
        return not group or key == group or key.startswith(group + ".")

    def put_for(self, time: int, key: str, value: str, ttl: int) -> str | None:
        self.now = time
        old = self._peek(key)
        self._set(key, value).expires = time + ttl
        return old

    def get_at(self, time: int, key: str) -> str | None:
        self.now = time
        return self.get(key)

    def time_left(self, time: int, key: str) -> int | None:
        self.now = time
        entry = self._find(key)
        if entry is None:
            return None
        return -1 if entry.expires == inf else entry.expires - time

    def begin(self) -> int:
        self.keys("")  # drop expired keys, so they are not saved
        self.saved.append(deepcopy(self.entries))
        return len(self.saved)

    def commit(self) -> bool:
        if not self.saved:
            return False
        self.saved.pop()
        return True

    def rollback(self) -> bool:
        if not self.saved:
            return False
        self.entries = self.saved.pop()
        return True

    def changed(self) -> list[str]:
        if not self.saved:
            return []
        before = self.saved[-1]
        every = set(self.keys("")) | before.keys()
        return sorted(k for k in every if self._peek(k) != (before[k].value if k in before else None))
