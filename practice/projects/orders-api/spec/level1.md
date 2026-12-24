A shop exposes its orders over HTTP. Your class gets the base address, such as `http://127.0.0.1:5000`, in its constructor. In Java, `Json.java` is there for you; in Python use `json` and `urllib`.

`GET /orders/{id}` returns an order:

```json
{ "id": "A1", "customer": "ana", "status": "paid",
  "lines": [{ "sku": "mug", "quantity": 2, "unitCents": 750, "discountCents": 100 }] }
```

- `orderTotal` returns the total in cents: for each line, quantity times `unitCents`, minus `discountCents` once per line. The discount may be missing or null, meaning 0.
- Return null if the server answers 404.
- Ids can contain spaces and slashes, so encode them in the address.

```java
Integer orderTotal(String id)
```

```python
def order_total(self, id: str) -> int | None
```
