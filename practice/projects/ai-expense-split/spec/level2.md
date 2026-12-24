- `settle` returns a list of payments that brings everyone to 0, as `"from>to:cents"`. Repeatedly let the person who owes the most pay the person who is owed the most, as much as possible. Among equals, take the first by name. It records nothing.
- `undo` removes the most recent accepted expense and returns true, or false if there is none. People who no longer appear in any expense are forgotten.
- `spent` returns a person's total share of all expenses: what they cost, not what they paid.

```java
List<String> settle()
boolean undo()
int spent(String person)
```

```python
def settle(self) -> list[str]
def undo(self) -> bool
def spent(self, person: str) -> int
```
