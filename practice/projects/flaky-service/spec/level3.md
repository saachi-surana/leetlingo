- A 429 or 503 answer may carry a `Retry-After-Ms` header with a whole number of milliseconds. When it does, wait at least that long instead of your own delay. If it asks for more than 1000 milliseconds, give up at once and return null.
- Return the last good temperature for the city instead of null when you give up on a failure that might have recovered. It must come from an earlier call on the same object. 404 and 400 still return null.
- `requests` returns how many HTTP requests this object has sent.

```java
int requests()
```

```python
def requests(self) -> int
```
