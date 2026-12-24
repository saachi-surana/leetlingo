Deleted files now go to the trash first. `time` is in seconds and never decreases between calls.

- The constructor stays the same. The trash keeps a file for **100 seconds**: a file deleted at time `t` can be restored while `time < t + 100`.
- `deleteAt` moves a file to the trash and returns its size, or null if there is no such file. The same path can be in the trash several times.
- `restore` brings back the most recently deleted file for a path and returns true. It returns false if nothing restorable is in the trash for that path, or the path is in use again.
- `trashSize` returns the total size of files that can still be restored at that time.

`delete` still works, at the latest time seen so far, and also fills the trash. Trashed files do not appear in `size` or any report. When a path was deleted several times, restoring takes them newest first.

```java
Integer deleteAt(int time, String path)
boolean restore(int time, String path)
int trashSize(int time)
```

```python
def delete_at(self, time: int, path: str) -> int | None
def restore(self, time: int, path: str) -> bool
def trash_size(self, time: int) -> int
```
