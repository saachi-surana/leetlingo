You have joined a team with existing code. Read `ApiClient` and `PriceRules` first (`api_client.py` and `price_rules.py` in Python). Use them, and do not change them: other teams rely on them. You only write `Catalog`, whose constructor gets the service address.

The test server counts requests and watches headers.

`GET /items/{sku}` returns an item such as `{ "sku": "mug", "price": 900, "sale": 750 }`.

- `price` returns what a shopper pays in cents, using the team's price rules. Return null when the item does not exist (404) or is not for sale.
- `basket` adds up the prices of a list of SKUs, which may contain repeats. If any of them has no price, return null.
- Within one `basket` call, ask for each SKU only once.
- For any other status, throw an exception: hiding a server error as "no price" would be wrong.

```java
Integer price(String sku)
Integer basket(List<String> skus)
```

```python
def price(self, sku: str) -> int | None
def basket(self, skus: list[str]) -> int | None
```
