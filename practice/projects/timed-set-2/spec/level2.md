Replace every run of two or more identical lines in a row with a single line followed by ` (xN)`, where N is the length of the run. Keep other lines as they are.

Example: `["ok", "retry", "retry", "ok"]` gives `["ok", "retry (x2)", "ok"]`.

```java
List<String> collapse(List<String> lines)
```

```python
def collapse(lines: list[str]) -> list[str]
```
