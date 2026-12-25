The shop now writes its own notes on parts. The supplier knows nothing about them.

- `note` sets the note of a part, and replaces an earlier one. The text is never empty. It returns false if the part is not in the local copy.
- `notes` returns all notes as `"sku:text"`, ordered by sku.
- A new version of a part keeps its note. When a part leaves the local copy, its note is deleted. If the part comes back in a later change, it has no note.

The supplier keeps its changes only for some time. If a token is too old, `/changes` answers **410**. This can also happen in the middle, after some pages of changes. Those pages count as applied, so a note that was deleted with them does not come back.

`sync` then does a full import, like `importAll`, and returns the number of parts in the copy. After every full import, the notes of all parts that are still offered must be there, and the notes of all others must be gone. The next `sync` goes on from the token of this import.

```java
boolean note(String sku, String text)
List<String> notes()
```

```python
def note(self, sku: str, text: str) -> bool
def notes(self) -> list[str]
```
