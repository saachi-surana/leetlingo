- `lowStock` lists SKUs with fewer than `below` units as `"sku:units"`, fewest first, then by SKU.
- `categoryTotals` lists every category as `"category:units"`, most units first, then by name.
- `bestSellers` returns the `n` SKUs with the most units shipped, most first, then by SKU. SKUs that never shipped are left out.

```java
List<String> lowStock(int below)
List<String> categoryTotals()
List<String> bestSellers(int n)
```

```python
def low_stock(self, below: int) -> list[str]
def category_totals(self) -> list[str]
def best_sellers(self, n: int) -> list[str]
```
