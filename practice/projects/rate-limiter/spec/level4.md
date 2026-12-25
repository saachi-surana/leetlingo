- `configureGroup` gives a named group a sliding limit in units, replacing any earlier settings and clearing its usage. Members stay.
- `join` puts a configured client in a group, moving it out of any other. It returns false if the client or group is not configured. Earlier usage does not move with it.
- From now on a request by a member must fit **both** its own limit and its group's, and uses up both. If either refuses, neither is used, and the refusal is counted for the client only.
- `refund` undoes the client's most recent allowed request that still counts against its own current window, giving the units back to the client and to the group it was charged to. It returns the cost, or 0 if there is nothing to refund.

For a member, `remaining` is the smaller of the two, and `retryAfter` must satisfy both limits. Refunded units no longer count in `busiestWindow`. Configuring a client again keeps its group.

```java
void configureGroup(String group, int limit, int window)
boolean join(String client, String group)
int refund(int time, String client)
```

```python
def configure_group(self, group: str, limit: int, window: int) -> None
def join(self, client: str, group: str) -> bool
def refund(self, time: int, client: str) -> int
```
