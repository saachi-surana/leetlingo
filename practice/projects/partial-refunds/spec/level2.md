Requests fail, and people press the button twice. A refund must still happen only once.

- After a 5xx answer, wait at least 20 milliseconds and send the same request again, up to **3** requests in total. The refund may have been made although you got an error.
- The payment service helps you. If it already has a refund with this reference, for the same payment and amount, it answers 201 again and pays nothing.
- If all 3 requests fail, return `"pending"`. Nobody knows yet whether the money moved, so it must be safe to call `refund` again with the same values.
- Calling `refund` again after it succeeded returns `"refunded"`, and sends no second refund. This must also work when nothing is left of the payment, and from a new object: your process may have started again.
- If the reference was already used with another amount or for another payment, return `"mismatch"`. The payment's list of refunds shows you the first case. In the second case the service answers the POST with 409.
