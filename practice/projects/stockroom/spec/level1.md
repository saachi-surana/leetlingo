You are building the stock service for an online shop. It tracks how many units of each product (a SKU) are on the shelf.

- `addProduct` registers a SKU with a category and 0 units. It returns false if the SKU already exists.
- `receive` adds units and returns the new count, or null for an unknown SKU.
- `ship` removes units and returns the new count. It returns null, and changes nothing, for an unknown SKU or when there are too few units.
- `count` returns the units on the shelf, or null for an unknown SKU.

```java
boolean addProduct(String sku, String category)
Integer receive(String sku, int units)
Integer ship(String sku, int units)
Integer count(String sku)
```

```python
def add_product(self, sku: str, category: str) -> bool
def receive(self, sku: str, units: int) -> int | None
def ship(self, sku: str, units: int) -> int | None
def count(self, sku: str) -> int | None
```
