from dataclasses import dataclass

from api_client import ApiClient
from price_rules import cents

REST = 2  # uses to serve from memory after a 5xx

@dataclass
class Known:
    item: dict
    etag: str
    stale: bool = False
    rest_left: int = 0

class Catalog:
    def __init__(self, base_url: str) -> None:
        self.api = ApiClient(base_url)
        self.known: dict[str, Known] = {}
        self.downloaded = 0

    def price(self, sku: str) -> int | None:
        item = self._item(sku)
        value = -1 if item is None else cents(item)
        return None if value < 0 else value

    def basket(self, skus: list[str]) -> int | None:
        prices = {sku: self.price(sku) for sku in dict.fromkeys(skus)}
        if None in prices.values():
            return None
        return sum(prices[sku] for sku in skus)

    def downloads(self) -> int:
        return self.downloaded

    def stale(self) -> list[str]:
        return sorted(sku for sku, k in self.known.items() if k.stale)

    def _item(self, sku: str) -> dict | None:
        """The item, or None if it does not exist."""
        old = self.known.get(sku)
        if old and old.rest_left:
            old.rest_left -= 1
            return old.item
        reply = self.api.get(f"/items/{sku}", {"If-None-Match": old.etag} if old else {})
        if reply.status == 200:
            self.downloaded += 1
            self.known[sku] = Known(reply.body, reply.etag)
            return reply.body
        if reply.status == 304:
            old.stale = False
            return old.item
        if reply.status == 404:
            self.known.pop(sku, None)
            return None
        if reply.status >= 500 and old:
            old.stale = True
            old.rest_left = REST
            return old.item
        raise RuntimeError(f"HTTP {reply.status} for {sku}")
