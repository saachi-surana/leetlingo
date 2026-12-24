- `snapshot` saves the current files under a name and returns how many there are. Using a name again replaces that snapshot.
- `diff` compares two snapshots and returns the changes from the first to the second, sorted by path: `"+path"` for a new file, `"-path"` for a missing one, `"~path"` for one whose size changed. It returns null if either name is unknown. The name `"current"` always means the files as they are now, and cannot be used for a snapshot: `snapshot` returns null.
- `revert` makes the files match a snapshot again and returns true, or false if the name is unknown. Files that exist now but not in the snapshot go to the trash at that time. The trash is otherwise unchanged. Snapshots survive a revert.

A moved file shows up as one missing and one new. Sort the list by path, ignoring the mark in front.

```java
Integer snapshot(String name)
List<String> diff(String first, String second)
boolean revert(int time, String name)
```

```python
def snapshot(self, name: str) -> int | None
def diff(self, first: str, second: str) -> list[str]
def revert(self, time: int, name: str) -> bool
```
