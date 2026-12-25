You are loading contacts into a CRM that has a login, a batch limit, and a habit of rejecting some rows. The constructor gets its base address. The test server watches how often you log in and what you send.

1. `POST /token` with `{ "client": "importer" }` returns `{ "token": "t1" }`.
2. `POST /contacts` with the header `Authorization: Bearer t1` and `{ "emails": ["a@x.io", "b@x.io"] }` returns `{ "created": 2, "rejected": [] }`.

- `importAll` sends the emails in batches of at most **3**, in order, and returns how many were created.
- Send nothing at all for an empty list, not even a login.
- Log in once per object and keep the token, however many times `importAll` is called.

```java
int importAll(List<String> emails)
```

```python
def import_all(self, emails: list[str]) -> int
```
