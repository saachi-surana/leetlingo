import json
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import urlopen

class OrdersClient:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def order_total(self, id: str) -> int | None:
        order = self._get(f"/orders/{quote(id, safe='')}")
        return None if order is None else self._total(order)

    @staticmethod
    def _total(order: dict) -> int:
        return sum(l["quantity"] * l["unitCents"] - (l.get("discountCents") or 0) for l in order["lines"])

    def _get(self, path: str) -> dict | None:
        """The parsed body, or None for 404."""
        try:
            with urlopen(self.base + path) as response:
                return json.load(response)
        except HTTPError as e:
            if e.code == 404:
                return None
            raise
