class RefundDesk:
    def __init__(self, base_url: str) -> None:
        pass

    def refund(self, reference: str, payment_id: str, cents: int) -> str:
        raise NotImplementedError
