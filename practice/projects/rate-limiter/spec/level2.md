- `refused` returns how many requests from a client have been refused in total, including requests made while it was not configured. It is 0 for a client never seen.
- `noisiest` returns the `n` clients with the most refusals as `"client:refusals"`, most first, then by name. Clients with none are left out.
- `busiestWindow` returns the start time of the window in which the client had the most allowed requests, or null if it has had none. On a tie, return the earliest. Only windows since the client was last configured count.

Configuring a client does not reset its refusals.

```java
int refused(String client)
List<String> noisiest(int n)
Integer busiestWindow(String client)
```

```python
def refused(self, client: str) -> int
def noisiest(self, n: int) -> list[str]
def busiest_window(self, client: str) -> int | None
```
