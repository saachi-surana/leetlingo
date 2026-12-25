You are building the component that decides whether an API request may go ahead. `time` is in seconds, starts at 0, and never decreases between calls.

- `configure` gives a client a limit of `limit` requests per window of `window` seconds. Configuring a client again replaces the settings and clears its usage.
- `allow` decides one request. It returns false for a client that was never configured, or whose limit is used up in the current window. Refused requests do not use up any limit.
- `remaining` returns how many more requests the client could make in the current window, or null if it was never configured.

Windows are aligned to time 0: with a 10-second window, times 0 to 9 share one window and 10 to 19 the next.

```java
void configure(String client, int limit, int window)
boolean allow(int time, String client)
Integer remaining(int time, String client)
```

```python
def configure(self, client: str, limit: int, window: int) -> None
def allow(self, time: int, client: str) -> bool
def remaining(self, time: int, client: str) -> int | None
```
