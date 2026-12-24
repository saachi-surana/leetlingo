Fixed windows let a client send double its limit around a boundary. Add a second kind of client.

- `configureSliding` sets up a client whose usage at time `t` is everything allowed in `(t - window, t]`. A request allowed at time `s` therefore stops counting at time `s + window`.
- `allowCost` decides a request that uses `cost` units of the limit, all or nothing. `allow` is the same with a cost of 1. A refusal counts once however large the cost.
- `retryAfter` returns how many seconds from `time` the client must wait until a request of that cost could be allowed if nothing else is sent, 0 if it would be allowed now, or null if it never could be. It does not send anything.

Both kinds of client support every method. `remaining` is in units. `busiestWindow` measures units and, for a sliding client, still groups by windows aligned to time 0.

```java
void configureSliding(String client, int limit, int window)
boolean allowCost(int time, String client, int cost)
Integer retryAfter(int time, String client, int cost)
```

```python
def configure_sliding(self, client: str, limit: int, window: int) -> None
def allow_cost(self, time: int, client: str, cost: int) -> bool
def retry_after(self, time: int, client: str, cost: int) -> int | None
```
