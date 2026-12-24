A payment service charges cards. Your class gets its base address in the constructor. The test server counts the charges it really made, and any duplicate fails the test.

`POST /payments` takes a JSON body and answers 201 with the payment:

```json
{ "order": "o1", "cents": 500 }
{ "id": "p1", "status": "charged" }
```

- `pay` sends the payment and returns its id. Send the header `Content-Type: application/json`.
- If the card is refused, the server answers 402 and `pay` returns `"refused"`.
- Order names may contain quotes, so build the JSON properly.

```java
String pay(String order, int cents)
```

```python
def pay(self, order: str, cents: int) -> str | None
```
