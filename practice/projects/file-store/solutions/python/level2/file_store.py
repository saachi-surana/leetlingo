class FileStore:
    def __init__(self) -> None:
        self.files: dict[str, int] = {}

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
        return self.files.pop(path, None)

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
