from api_client import ApiClient
from price_rules import cents

class Catalog:
    def __init__(self, base_url: str) -> None:
        self.api = ApiClient(base_url)

    def price(self, sku: str) -> int | None:
        item = self._item(sku)
        value = -1 if item is None else cents(item)
        return None if value < 0 else value

    def basket(self, skus: list[str]) -> int | None:
        prices = {sku: self.price(sku) for sku in dict.fromkeys(skus)}
        if None in prices.values():
            return None
        return sum(prices[sku] for sku in skus)

    def _item(self, sku: str) -> dict | None:
        """The item, or None if it does not exist."""
        reply = self.api.get(f"/items/{sku}", {})
        if reply.status == 200:
            return reply.body
        if reply.status == 404:
            return None
        raise RuntimeError(f"HTTP {reply.status} for {sku}")
