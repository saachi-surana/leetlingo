class FileStore:
    def __init__(self) -> None:
        pass

    def put(self, path: str, size: int) -> int | None:
        raise NotImplementedError

    def size(self, path: str) -> int | None:
        raise NotImplementedError

    def move(self, from_: str, to: str) -> bool:
        raise NotImplementedError

    def delete(self, path: str) -> int | None:
        raise NotImplementedError
