A note-taking app needs search. A word is a run of letters and digits; everything else separates words. Upper and lower case do not matter.

You start with a first draft written by an assistant. It compiles, reads well, and is wrong in several places. Use any assistant you like to repair and extend it. The tests are hidden, as in a real round: read the rules, find the cases yourself, and test before you trust.

- `add` stores a note under an id, replacing any note with that id.
- `remove` deletes a note and returns whether it existed.
- `search` returns the ids of the notes that contain **every** word of the query as a whole word: "art" does not match "start". Order by the total number of times the query's different words occur, most first, then by id. A query without any word returns an empty list.

```java
void add(String id, String text)
boolean remove(String id)
List<String> search(String query)
```

```python
def add(self, id: str, text: str) -> None
def remove(self, id: str) -> bool
def search(self, query: str) -> list[str]
```
