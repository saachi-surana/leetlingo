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
