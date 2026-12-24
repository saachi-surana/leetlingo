- A query word that ends in `*` matches every word that starts with it: `mil*` matches "milk" and "mild". All matching words count toward the order. A lone `*` is not a word.
- Words between double quotes must appear next to each other, in that order: `"new bike"`. Each place where the phrase occurs counts once. Quotes and other words can be mixed. `*` has no special meaning inside quotes, and a quote that is never closed is ignored.
- `suggest` returns up to `n` different words from all notes that start with the given letters, in lower case. The most frequent come first, then alphabetical order.

```java
List<String> suggest(String start, int n)
```

```python
def suggest(self, start: str, n: int) -> list[str]
```
