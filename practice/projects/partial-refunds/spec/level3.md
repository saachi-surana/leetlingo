Each refund also needs a credit note in the accounting service, which has the same base address:

- `POST /notes` with `{ "reference": "r2", "payment": "p1", "cents": 800 }` answers 201.
- `GET /notes?payment=p1` returns `{ "notes": [{ "reference": "r2", "payment": "p1", "cents": 800 }] }`, with all notes of the payment.

This service does **not** recognize a repeated reference: if you post a note twice, there are two notes. The test server fails you for that.

- `refund` first makes the refund, and then the note. It returns `"refunded"` only when both exist.
- After a 5xx answer to `POST /notes`, the note may have been saved or not. Wait at least 20 milliseconds, and look before you post again. Post at most 3 times per call, and then return `"pending"`.
- The GET requests follow the rules of level 2.
- The process may stop between the two steps. Calling `refund` again with the same values must then finish the missing step only.
