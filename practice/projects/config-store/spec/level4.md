Operators want to try changes and back out.

- `begin` opens a transaction and returns how many are now open. Transactions nest.
- `commit` keeps the changes of the innermost open transaction, folding them into the one around it if there is one. It returns false if none is open.
- `rollback` undoes every change made since the innermost open transaction began, including values, expiry times and read counts, and closes it. It returns false if none is open.
- `changed` lists, sorted, the keys whose value differs from when the innermost open transaction began, including keys added, removed or expired since. With none open it returns an empty list.

Changes are visible straight away, before any commit. Rolling back does not turn back the clock: a restored key that has since expired stays expired.

```java
int begin()
boolean commit()
boolean rollback()
List<String> changed()
```

```python
def begin(self) -> int
def commit(self) -> bool
def rollback(self) -> bool
def changed(self) -> list[str]
```
