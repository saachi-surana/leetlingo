You are building the metadata layer of a file storage service. It tracks paths and sizes, not contents. Paths look like `/photos/2024/beach.jpg`: they start with `/`, never end with one, and folders exist only because files are in them.

- `put` stores a file, replacing any file already at that path. It returns the size of the file it replaced, or null if the path was free.
- `size` returns a file's size, or null if there is no such file.
- `move` renames a file. It returns false, and changes nothing, if `from` does not exist or `to` is already taken. Moving a file onto itself counts as taken.
- `delete` removes a file and returns its size, or null if there is no such file.

```java
Integer put(String path, int size)
Integer size(String path)
boolean move(String from, String to)
Integer delete(String path)
```

```python
def put(self, path: str, size: int) -> int | None
def size(self, path: str) -> int | None
def move(self, from_: str, to: str) -> bool
def delete(self, path: str) -> int | None
```
