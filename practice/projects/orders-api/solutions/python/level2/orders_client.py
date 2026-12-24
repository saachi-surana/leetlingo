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

    def customer_total(self, customer: str) -> int:
        return sum(self._total(o) for o in self._orders(customer))

    def largest_orders(self, customer: str, n: int) -> list[str]:
        ranked = sorted(self._orders(customer), key=lambda o: (-self._total(o), o["id"]))
        return [o["id"] for o in ranked[:n]]

    def _orders(self, customer: str) -> list[dict]:
        """Every order of a customer that is not cancelled, from all pages."""
        found, cursor = [], None
        while True:
            extra = f"&cursor={quote(cursor, safe='')}" if cursor else ""
            page = self._get(f"/orders?customer={quote(customer, safe='')}{extra}")
            found += [o for o in page["orders"] if o["status"] != "cancelled"]
            cursor = page.get("nextCursor")
            if not cursor:
                return found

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
