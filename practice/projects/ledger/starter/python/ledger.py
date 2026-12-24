class Ledger:
    def __init__(self) -> None:
        pass

    def open(self, id: str) -> bool:
        raise NotImplementedError

    def credit(self, id: str, amount: int) -> int | None:
        raise NotImplementedError

    def debit(self, id: str, amount: int, category: str) -> int | None:
        raise NotImplementedError

    def balance(self, id: str) -> int | None:
        raise NotImplementedError
