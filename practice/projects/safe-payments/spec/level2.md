The answer can get lost **after** the card was charged. The service protects you if every request carries an `Idempotency-Key` header: a repeat with the same key returns the first answer and does not charge again.

- Send a key with every payment. Repeats of the same payment must use the same key, and different orders different keys.
- On a 5xx answer or a broken connection, try again, up to 3 requests in total, waiting at least 20 milliseconds in between. Return null if all three fail.
- Do not repeat after 402.
