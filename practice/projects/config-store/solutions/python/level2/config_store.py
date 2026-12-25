from dataclasses import dataclass

@dataclass
class Entry:
    value: str = ""
    reads: int = 0

class ConfigStore:
    def __init__(self) -> None:
        self.entries: dict[str, Entry] = {}

    def _find(self, key: str) -> Entry | None:
        """The live entry for a key."""
        return self.entries.get(key)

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
        self._set(key, value)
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
        return sorted(k for k in self.entries if self._in_group(k, group))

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
