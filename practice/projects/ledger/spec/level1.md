You are building the ledger behind a small payments product. All state lives in memory and all amounts are whole cents. No method should throw for bad input: return the failure value the spec gives.

- `open` creates an account with balance 0. It returns false, and changes nothing, if the id is already taken.
- `credit` adds money and returns the new balance, or null if the account does not exist.
- `debit` removes money and returns the new balance. It returns null, and changes nothing, if the account does not exist or would go below 0. Every debit names a `category`, which level 1 only has to accept.
- `balance` returns the current balance, or null if the account does not exist.

Amounts are always at least 1.

```java
boolean open(String id)
Integer credit(String id, int amount)
Integer debit(String id, int amount, String category)
Integer balance(String id)
```

```python
def open(self, id: str) -> bool
def credit(self, id: str, amount: int) -> int | None
def debit(self, id: str, amount: int, category: str) -> int | None
def balance(self, id: str) -> int | None
```
