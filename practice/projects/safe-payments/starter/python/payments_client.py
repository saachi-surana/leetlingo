class PaymentsClient:
    def __init__(self, base_url: str) -> None:
        pass

    def pay(self, order: str, cents: int) -> str | None:
        raise NotImplementedError
