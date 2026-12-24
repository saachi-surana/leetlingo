Some settings should only apply for a while. `time` is in seconds and never decreases between calls.

- `putFor` sets a key that expires: it exists while `now < time + ttl`. It returns the value replaced, or null.
- `getAt` is `get` at a given time.
- `timeLeft` returns the seconds until a key expires, -1 if it never expires, or null if it does not exist.

Every older method acts at the latest time seen so far, which starts at 0. An expired key behaves exactly like a removed key everywhere, and its reads are forgotten. `put` clears any expiry; `increment` keeps it.

```java
String putFor(int time, String key, String value, int ttl)
String getAt(int time, String key)
Integer timeLeft(int time, String key)
```

```python
def put_for(self, time: int, key: str, value: str, ttl: int) -> str | None
def get_at(self, time: int, key: str) -> str | None
def time_left(self, time: int, key: str) -> int | None
```
