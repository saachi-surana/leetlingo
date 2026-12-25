Some failures go away. Retry when the answer is 429, 500, 502, 503 or 504, or when the connection breaks. Never retry 400 or 404: they will not change.

- Make at most **4** requests per call. If the fourth fails too, return null.
- Before retry number k (1, 2, 3), wait at least `50 * 2^(k-1)` milliseconds: 50, 100, then 200. Do not wait more than a second.

Java's `HttpClient` may quietly repeat a GET by itself when a connection breaks. The tests allow for that.
