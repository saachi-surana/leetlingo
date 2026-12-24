Support staff need to undo mistakes and answer "what was my balance then?"

- `creditAt` and `debitAt` do what `credit` and `debit` do, at a given time, and return an entry id instead of a balance: `"e1"`, `"e2"` and so on. **Every** successful credit, debit and capture takes the next entry number, including those made by the older methods. They return null when the movement fails.
- `reverse` undoes one entry at the given time and returns true. Reversing a credit removes the money and needs that much **available**. Reversing a debit or capture returns the money. It returns false if the entry is unknown, already reversed, or cannot be covered. A reversal is not itself an entry.
- `balanceAt` returns the balance as it stood at the end of second `time`, or null if the account does not exist. Reversals take effect when they are made; they do not rewrite the past.

A reversed debit no longer counts in `topCategories`, and a category whose total becomes 0 is not listed. `mostActive` ignores reversed entries. Older methods act at the latest time seen so far, which starts at 0.

```java
String creditAt(int time, String id, int amount)
String debitAt(int time, String id, int amount, String category)
boolean reverse(int time, String entryId)
Integer balanceAt(String id, int time)
```

```python
def credit_at(self, time: int, id: str, amount: int) -> str | None
def debit_at(self, time: int, id: str, amount: int, category: str) -> str | None
def reverse(self, time: int, entry_id: str) -> bool
def balance_at(self, id: str, time: int) -> int | None
```
