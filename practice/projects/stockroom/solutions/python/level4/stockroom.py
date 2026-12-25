from dataclasses import dataclass, field

@dataclass
class Reservation:
    order: str
    units: int
    expires: int

@dataclass
class Product:
    sku: str
    category: str
    units: int = 0
    shipped: int = 0
    reservations: list[Reservation] = field(default_factory=list)  # oldest first
    history: dict[int, int] = field(default_factory=dict)

    def free(self, time: int) -> int:
        self.reservations = [r for r in self.reservations if r.expires > time]
        return self.units - sum(r.units for r in self.reservations)

class Stockroom:
    def __init__(self) -> None:
        self.products: dict[str, Product] = {}
        self.now = 0
        self.merged_into: dict[str, str] = {}

    def add_product(self, sku: str, category: str) -> bool:
        if self._find(sku):
            return False
        self.products[sku] = Product(sku, category)
        return True

    def receive(self, sku: str, units: int) -> int | None:
        product = self._find(sku)
        return self._change(product, units) if product else None

    def ship(self, sku: str, units: int) -> int | None:
        product = self._find(sku)
        if product is None or product.free(self.now) < units:
            return None
        product.shipped += units
        return self._change(product, -units)

    def count(self, sku: str) -> int | None:
        product = self._find(sku)
        return product.units if product else None

    def _find(self, sku: str) -> Product | None:
        while sku in self.merged_into:
            sku = self.merged_into[sku]
        return self.products.get(sku)

    def _change(self, product: Product, units: int) -> int:
        product.units += units
        if units:
            product.history[self.now] = product.units
        return product.units

    def low_stock(self, below: int) -> list[str]:
        low = sorted((p.units, p.sku) for p in self.products.values() if p.units < below)
        return [f"{sku}:{units}" for units, sku in low]

    def category_totals(self) -> list[str]:
        totals: dict[str, int] = {}
        for p in self.products.values():
            totals[p.category] = totals.get(p.category, 0) + p.units
        return [f"{c}:{n}" for c, n in sorted(totals.items(), key=lambda t: (-t[1], t[0]))]

    def best_sellers(self, n: int) -> list[str]:
        sold = sorted((-p.shipped, p.sku) for p in self.products.values() if p.shipped)
        return [sku for _, sku in sold[:n]]

    def reserve(self, time: int, order: str, sku: str, units: int, ttl: int) -> bool:
        self.now = time
        product = self._find(sku)
        if product is None or product.free(time) < units:
            return False
        product.reservations.append(Reservation(order, units, time + ttl))
        return True

    def confirm(self, time: int, order: str) -> int:
        self.now = time
        total = 0
        for product in self.products.values():
            units = self._release(product, order)
            product.shipped += units
            self._change(product, -units)
            total += units
        return total

    def cancel(self, time: int, order: str) -> int:
        self.now = time
        return sum(self._release(p, order) for p in self.products.values())

    def free(self, time: int, sku: str) -> int | None:
        self.now = time
        product = self._find(sku)
        return product.free(time) if product else None

    def _release(self, product: Product, order: str) -> int:
        """Drop an order's live reservations on one product; returns their units."""
        before = product.free(self.now)
        product.reservations = [r for r in product.reservations if r.order != order]
        return product.free(self.now) - before

    def merge(self, time: int, from_: str, into: str) -> bool:
        self.now = time
        a, b = self._find(from_), self._find(into)
        if a is None or b is None or a is b:
            return False
        del self.products[a.sku]
        self.merged_into[a.sku] = b.sku
        b.shipped += a.shipped
        b.reservations += a.reservations
        self._change(b, a.units)
        return True

    def stocktake(self, time: int, sku: str, counted: int) -> int | None:
        self.now = time
        product = self._find(sku)
        if product is None:
            return None
        difference = counted - product.units
        self._change(product, difference)
        while product.free(time) < 0:
            product.reservations.pop()
        return difference

    def history(self, sku: str) -> list[str]:
        product = self._find(sku)
        return [f"{t}:{n}" for t, n in product.history.items()] if product else []
