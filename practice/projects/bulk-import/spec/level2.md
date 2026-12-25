- A token can expire at any moment: the server then answers 401. Log in again **once** and send the same batch again. If the new token is refused too, throw an exception.
- Rows can be rejected while the rest of the batch is created: `"rejected": [{ "email": "bad", "reason": "invalid" }]`. `rejected` returns every rejected row so far as `"email:reason"`, in the order you sent them. The server does not promise any order.
- Drop repeated emails before sending, keeping the first of each. Compare them without regard to upper and lower case, and send them in lower case. This covers earlier imports by the same object too.

```java
List<String> rejected()
```

```python
def rejected(self) -> list[str]
```
