A key belongs to group `g` if it is `g` itself or starts with `g.`. The empty string is the group of every key.

- `keys` lists the keys in a group, sorted.
- `mostRead` returns the `n` keys in a group with the most reads as `"key=reads"`, most first, then by key. A read is a `get` that found a value. Keys with no reads are left out. Removing a key forgets its reads; replacing its value does not.
- `removeGroup` deletes every key in a group and returns how many were deleted.

```java
List<String> keys(String group)
List<String> mostRead(String group, int n)
int removeGroup(String group)
```

```python
def keys(self, group: str) -> list[str]
def most_read(self, group: str, n: int) -> list[str]
def remove_group(self, group: str) -> int
```
