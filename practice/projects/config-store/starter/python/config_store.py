class ConfigStore:
    def __init__(self) -> None:
        pass

    def put(self, key: str, value: str) -> str | None:
        raise NotImplementedError

    def get(self, key: str) -> str | None:
        raise NotImplementedError

    def remove(self, key: str) -> bool:
        raise NotImplementedError

    def increment(self, key: str, by: int) -> int | None:
        raise NotImplementedError
