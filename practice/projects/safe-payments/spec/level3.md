Your process can crash and start again between requests, so a key made up at random is lost. A second object must be able to repeat the payment safely.

- Derive the key from the order, so that `pay` for the same order always uses the same key, even from a new object.
- The server answers 409 when a key is reused with a different amount. `pay` then returns `"mismatch"`.
- If the server answers 425, the first request with that key is still being processed. Wait at least 20 milliseconds and ask again, still within 3 requests.
- `refund` sends `POST /payments/{id}/refund` with an empty JSON object and its own key, under the same retry rules. It returns true once refunded (200) and false for an unknown payment (404) or when it gives up.

```java
boolean refund(String paymentId)
```

```python
def refund(self, payment_id: str) -> bool
```
