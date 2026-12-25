KEEP_SECONDS = 100
CURRENT = "current"

class FileStore:
    def __init__(self) -> None:
        self.files: dict[str, int] = {}
        self.trash: dict[str, list[tuple[int, int]]] = {}  # path -> [(size, deleted at)], oldest first
        self.now = 0
        self.snapshots: dict[str, dict[str, int]] = {}

    def put(self, path: str, size: int) -> int | None:
        old = self.files.get(path)
        self.files[path] = size
        return old

    def size(self, path: str) -> int | None:
        return self.files.get(path)

    def move(self, from_: str, to: str) -> bool:
        if from_ not in self.files or to in self.files:
            return False
        self.files[to] = self.files.pop(from_)
        return True

    def delete(self, path: str) -> int | None:
        return self.delete_at(self.now, path)

    def usage(self, folder: str) -> int:
        return sum(size for _, size in self._inside(folder))

    def largest(self, folder: str, n: int) -> list[str]:
        ranked = sorted(self._inside(folder), key=lambda f: (-f[1], f[0]))
        return [f"{path}({size})" for path, size in ranked[:n]]

    def children(self, folder: str) -> list[str]:
        start = len(self._prefix(folder))
        names = set()
        for path, _ in self._inside(folder):
            name, slash, _ = path[start:].partition("/")
            names.add(name + slash)
        return sorted(names)

    @staticmethod
    def _prefix(folder: str) -> str:
        return "/" if folder == "/" else folder + "/"

    def _inside(self, folder: str) -> list[tuple[str, int]]:
        prefix = self._prefix(folder)
        return [(p, s) for p, s in self.files.items() if p.startswith(prefix)]

    def delete_at(self, time: int, path: str) -> int | None:
        self.now = time
        size = self.files.pop(path, None)
        if size is not None:
            self.trash.setdefault(path, []).append((size, time))
        return size

    def restore(self, time: int, path: str) -> bool:
        self.now = time
        versions = self.trash.get(path)
        if path in self.files or not versions or not self._restorable(versions[-1], time):
            return False
        self.files[path] = versions.pop()[0]
        return True

    def trash_size(self, time: int) -> int:
        self.now = time
        return sum(v[0] for versions in self.trash.values() for v in versions if self._restorable(v, time))

    @staticmethod
    def _restorable(version: tuple[int, int], time: int) -> bool:
        return time < version[1] + KEEP_SECONDS

    def snapshot(self, name: str) -> int | None:
        if name == CURRENT:
            return None
        self.snapshots[name] = dict(self.files)
        return len(self.files)

    def diff(self, first: str, second: str) -> list[str] | None:
        a, b = self._named(first), self._named(second)
        if a is None or b is None:
            return None
        out = []
        for path in sorted(a.keys() | b.keys()):
            if path not in a:
                out.append("+" + path)
            elif path not in b:
                out.append("-" + path)
            elif a[path] != b[path]:
                out.append("~" + path)
        return out

    def revert(self, time: int, name: str) -> bool:
        self.now = time
        saved = self.snapshots.get(name)
        if saved is None:
            return False
        for path in [p for p in self.files if p not in saved]:
            self.delete_at(time, path)
        self.files = dict(saved)
        return True

    def _named(self, name: str) -> dict[str, int] | None:
        return self.files if name == CURRENT else self.snapshots.get(name)
