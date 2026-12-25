The full import is slow, so the supplier also has a list of changes. `GET /changes?since=...` returns the changes after a token, oldest first:

```json
{
  "changes": [
    { "type": "upsert", "part": { "sku": "B7", "name": "Brake pad", "price": 480 } },
    { "type": "delete", "sku": "C1" }
  ],
  "token": "t/14&=",
  "more": true
}
```

- An `upsert` is a new part, or a new version of a known one. It always has the whole part.
- A `delete` can be about a part that you do not have. Ignore it then.
- The `token` of this answer marks the position after its changes. If `more` is true, ask again with that token. If it is false, keep the token for the next `sync`.
- A token can contain any character too.

The first token comes from the import. Each page of `/parts` shows the catalogue at the moment of its request, and its `token` marks that moment. The supplier can change a part while you read. If its page was already read, you have the old version. After the next `sync`, the copy must be right all the same, so choose the token to go on from in such a way that no change can be missed. A change that is already in your copy does no harm, and it still counts in the result of `sync`.

`sync` reads all new changes and applies them in their order. It returns how many changes it has read, including those that made no difference. If there was no import yet, `sync` does what `importAll` does, returns the same number, and does not ask for changes.

`importAll` can also be called again later. The next `sync` then goes on from the token of the newest import.

```java
int sync()
```

```python
def sync(self) -> int
```
