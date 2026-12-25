A group of friends shares costs on a trip. All amounts are whole cents.

You start with a first draft written by an assistant. It compiles, reads well, and is wrong in several places. Use any assistant you like to repair and extend it. The tests are hidden, as in a real round: read the rules, find the cases yourself, and test before you trust.

- `addExpense` records that `payer` paid `cents` for the people in `shared`, split as evenly as possible. When it does not divide evenly, the first people in the list each pay one cent more. It returns false, and changes nothing, if `cents` is less than 1, `shared` is empty, or `shared` names someone twice. The payer need not be in `shared`.
- `balance` returns what a person is owed (positive) or owes (negative). It is 0 for someone unknown.
- `people` lists everyone who ever paid or shared, sorted.

All balances always add up to exactly 0.

```java
boolean addExpense(String payer, int cents, List<String> shared)
int balance(String person)
List<String> people()
```

```python
def add_expense(self, payer: str, cents: int, shared: list[str]) -> bool
def balance(self, person: str) -> int
def people(self) -> list[str]
```
