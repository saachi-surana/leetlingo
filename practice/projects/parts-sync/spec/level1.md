A bike shop keeps a local copy of the catalogue of its supplier. The supplier has an API. The constructor gets its base address. The copy lives in memory, in your object, and is empty at first.

`GET /parts` returns the first page, and `GET /parts?cursor=...` the page after that cursor:

```json
{
  "parts": [{ "sku": "B7", "name": "Brake pad", "price": 450 }],
  "next": "p/B7+=",
  "token": "t/12&="
}
```

- `next` is the cursor of the next page. It is null on the last page. A page can have no parts and still have a `next`.
- A cursor can contain any character, so encode it in the address.
- You do not need `token` before level 2.
- Every request succeeds for now.

`importAll` reads all pages and replaces the whole local copy with what it has read. A part that the supplier no longer offers must be gone after that. It returns the number of parts in the copy.

`parts` returns the local copy as `"sku:name:price"`, ordered by sku. It sends no request. Skus are upper-case letters and digits. Everywhere in this project, compare them as plain text, so `A10` comes before `A2`.

```java
int importAll()
List<String> parts()
```

```python
def import_all(self) -> int
def parts(self) -> list[str]
```
