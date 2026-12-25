class Catalog:
    def __init__(self, base_url: str) -> None:
        pass

    def price(self, sku: str) -> int | None:
        raise NotImplementedError

    def basket(self, skus: list[str]) -> int | None:
        raise NotImplementedError
