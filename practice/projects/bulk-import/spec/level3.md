- If a batch gets a 5xx answer, stop there, and return how many were created so far. That batch was not saved.
- `left` returns the emails accepted by `importAll` that have not been sent successfully yet, in order.
- `resume` continues with what is left, under the same rules, and returns how many it created. Calling `importAll` again adds the new emails after what is left and then continues.
- If the server answers 413, the batch is too large for it. Halve the batch size, rounding down but never below 1, and send again; keep the smaller size from then on.

```java
List<String> left()
int resume()
```

```python
def left(self) -> list[str]
def resume(self) -> int
```
