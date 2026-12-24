A support desk has an export API for its tickets. Agents keep working while you read, so the list changes under you. The constructor gets the base address.

`GET /tickets` returns the first page, and `GET /tickets?cursor=...` the page after that cursor:

```json
{ "tickets": [{ "id": 7, "status": "open", "version": 3 }], "cursor": "s/3+=", "more": true }
```

Tickets are listed in the order of their last change, oldest change first. Each change gives the ticket a new, higher `version` and moves it to the end of the list. So you never miss a ticket, but one that changes while you read can appear a second time on a later page.

- `tickets` reads all pages, from the first one until `more` is false. It returns every ticket once, in its newest version, as `"id:status"`, ordered by id. Ids are numbers.
- A page can be empty and still have `more` set to true.
- A cursor can contain any character, so encode it in the address.
- Every request succeeds for now.

```java
List<String> tickets()
```

```python
def tickets(self) -> list[str]
```
