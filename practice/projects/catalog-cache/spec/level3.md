- If the service answers 5xx for an item you remember, use what you remember. If you do not remember it, throw as before.
- `stale` returns, sorted, the SKUs whose most recent answer came from memory because of a 5xx.
- While an item is stale, do not ask for it again for the next **2** times its price is needed; use memory. The time after that, ask again. Another 5xx starts the count over. `basket` counts as one use per different SKU.

```java
List<String> stale()
```

```python
def stale(self) -> list[str]
```
