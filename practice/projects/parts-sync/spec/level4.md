Now requests can fail.

- On **429**, the `Retry-After` header says how many whole **seconds** to wait. Wait at least that long, and send the same request again. Send each request at most **3** times. If the third answer is a 429 too, the request has failed.
- Any other status that is not 200 is a failure at once, without a second try. The only exception is the 410 of `/changes`, which still means what it did in level 3. The server always answers, so a lost connection does not need handling.

If a request fails, the method stops and returns null:

- A full import that fails changes nothing: the parts, the notes and the token stay as they were just before it began.
- When `sync` fails while it reads changes, the pages that came before stay applied. The next `sync` goes on after the last applied page, and returns only the number of changes that it has read itself.

The shop also wants a dry run. `preview` returns what a `sync` would change right now, without changing the parts, the notes or the token. It sends the same requests as `sync` would, with the same rules, so it also does a full import when `sync` would do one. It compares the copy as it is with the copy as it would be at the end:

- `"add B7"` for a part that is only there at the end
- `"change B7"` for a part whose name or price is different at the end
- `"remove B7"` for a part that is no longer there at the end

There is one entry for each such part, ordered by sku. Parts that are the same at the end are not listed, whatever happened in between. If a request fails, `preview` returns null.

The waits in the tests are at most one second each.

```java
Integer importAll()
Integer sync()
List<String> preview()
```

```python
def import_all(self) -> int | None
def sync(self) -> int | None
def preview(self) -> list[str] | None
```
