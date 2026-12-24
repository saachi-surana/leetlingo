Some orders are settled in several parts, so one ledger entry can have several rows, on both days.

- Compare the ledger amount with the **sum** of all rows that belong to the entry.
- An amount in the report can be negative, such as `-0.50`, when the provider took a part back. It counts in the sum.
- The provider sometimes lists the same payment twice, in one report or in two. Rows with the same `payment` are the same money, so count them once.
- If any row that belongs to the entry has another currency, return the currency line instead of comparing the amounts. In the tests, at most one other currency appears for an order.
- However many rows of an order are extra, return one `extra` line for it.
