Every item comes with an `ETag` header, a version label. Send it back as `If-None-Match`, and the server answers **304** with no body if nothing changed.

- Remember every item you have seen, and always ask with `If-None-Match` when you have its label. On a 304, use the item you remember.
- When the item changed, the server answers 200 with a new item and a new label. Remember those instead.
- Forget an item that has become 404.
- `downloads` returns how many times a full item was downloaded.

```java
int downloads()
```

```python
def downloads(self) -> int
```
