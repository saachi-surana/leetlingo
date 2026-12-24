class ConfigStore:
    def __init__(self) -> None:
        self.values: dict[str, str] = {}

    def put(self, key: str, value: str) -> str | None:
        old = self.values.get(key)
        self.values[key] = value
        return old

    def get(self, key: str) -> str | None:
        return self.values.get(key)

    def remove(self, key: str) -> bool:
        return self.values.pop(key, None) is not None

    def increment(self, key: str, by: int) -> int | None:
        old = self.values.get(key, "0")
        try:
            total = int(old) + by
        except ValueError:
            return None
        self.values[key] = str(total)
        return total
