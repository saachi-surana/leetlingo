from dataclasses import dataclass, field

@dataclass
class Product:
    sku: str
    category: str
    units: int = 0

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
        return self._change(product, -units)

    def count(self, sku: str) -> int | None:
        product = self._find(sku)
        return product.units if product else None

    def _find(self, sku: str) -> Product | None:
        return self.products.get(sku)

    def _change(self, product: Product, units: int) -> int:
        product.units += units
        return product.units
