Replace every `{n}` in the template, where n is a whole number without a sign, with `values[n]`. If there is no such value, leave the placeholder as it is. Text inserted from a value is never scanned again. Any other braces are ordinary text.

Example: `"Hi {0}, meet {1} and {9}"` with `["Ana", "{0}"]` gives `"Hi Ana, meet {0} and {9}"`.

```java
String fill(String template, List<String> values)
```

```python
def fill(template: str, values: list[str]) -> str
```
