class Stockroom:
    def __init__(self) -> None:
        pass

    def add_product(self, sku: str, category: str) -> bool:
        raise NotImplementedError

    def receive(self, sku: str, units: int) -> int | None:
        raise NotImplementedError

    def ship(self, sku: str, units: int) -> int | None:
        raise NotImplementedError

    def count(self, sku: str) -> int | None:
        raise NotImplementedError
