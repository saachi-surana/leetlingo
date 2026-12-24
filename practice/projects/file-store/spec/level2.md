A folder is written without a trailing slash, and `/` is the root. A file is in a folder if it is anywhere below it: `/a/b/c.txt` is in `/`, `/a` and `/a/b`, but not in `/a/b/c.txt` or `/a/bb`.

- `usage` returns the total size of all files in a folder. It is 0 for a folder with no files.
- `largest` returns the `n` largest files in a folder as `"path(size)"`, largest first, then by path.
- `children` lists the names directly inside a folder, sorted, with a trailing `/` on folders. Sort by the name including that slash.

```java
int usage(String folder)
List<String> largest(String folder, int n)
List<String> children(String folder)
```

```python
def usage(self, folder: str) -> int
def largest(self, folder: str, n: int) -> list[str]
def children(self, folder: str) -> list[str]
```
