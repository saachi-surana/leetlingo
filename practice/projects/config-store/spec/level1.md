You are building the in-memory store a fleet of services reads its settings from. Keys and values are strings. Keys use dots for grouping, such as `checkout.retry.limit`.

- `put` sets a key and returns the value it replaced, or null if the key was new.
- `get` returns the value, or null if the key does not exist.
- `remove` deletes a key and returns whether it existed.
- `increment` adds `by` (which may be negative) to a key holding a whole number and returns the new number. A missing key starts from 0. If the value is not a whole number, return null and change nothing.

```java
String put(String key, String value)
String get(String key)
boolean remove(String key)
Integer increment(String key, int by)
```

```python
def put(self, key: str, value: str) -> str | None
def get(self, key: str) -> str | None
def remove(self, key: str) -> bool
def increment(self, key: str, by: int) -> int | None
```
