from dataclasses import dataclass, field

@dataclass
class Product:
    sku: str
    category: str
    units: int = 0
    shipped: int = 0

class Stockroom:
    def __init__(self) -> None:
        self.products: dict[str, Product] = {}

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
        if product is None or product.units < units:
            return None
        product.shipped += units
        return self._change(product, -units)

    def count(self, sku: str) -> int | None:
        product = self._find(sku)
        return product.units if product else None

    def _find(self, sku: str) -> Product | None:
        return self.products.get(sku)

    def _change(self, product: Product, units: int) -> int:
        product.units += units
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
