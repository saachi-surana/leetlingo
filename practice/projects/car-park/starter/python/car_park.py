class CarPark:
    def __init__(self) -> None:
        pass

    def add_space(self, id: str, size: str) -> bool:
        raise NotImplementedError

    def park(self, time: int, plate: str, size: str) -> str | None:
        raise NotImplementedError

    def leave(self, time: int, plate: str) -> int | None:
        raise NotImplementedError

    def find(self, plate: str) -> str | None:
        raise NotImplementedError
