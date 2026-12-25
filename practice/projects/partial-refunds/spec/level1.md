Customers of a shop send back some of what they bought, and get that part of their money back. You write the class behind the refund button. Its constructor gets the base address of the payment service.

`GET /payments/{id}` returns a payment with the refunds made so far, or 404:

```json
{ "id": "p1", "cents": 5000, "refunds": [{ "reference": "r1", "cents": 1200 }] }
```

`POST /payments/{id}/refunds` with `{ "reference": "r2", "cents": 800 }` pays money back and answers 201. The reference is your own name for this refund.

`refund` gets that reference, the payment and the amount. It returns:

- `"invalid"` if the amount is not positive. Send no request at all then.
- `"unknown"` if there is no such payment.
- `"too much"` if the amount is more than what is left of the payment after its earlier refunds. Find this out before you send the refund: the service charges a fee for each refund it has to refuse, and the test server fails you for it.
- `"refunded"` if the money went back.

```java
String refund(String reference, String paymentId, int cents)
```

```python
def refund(self, reference: str, payment_id: str, cents: int) -> str
```
