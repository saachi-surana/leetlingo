Every morning, finance compares the payments in your own ledger with the report of the payment provider. You write the class that finds the differences. Its constructor gets the base address, which serves both. All times are in UTC.

`GET /ledger?day=2026-03-05` returns your payments of that day. Amounts are in the smallest unit of the currency:

```json
{ "entries": [{ "order": "A-1", "cents": 1999, "currency": "EUR", "at": "2026-03-05T10:00:00Z" }] }
```

`GET /report?day=2026-03-05` returns what the provider settled on that day, as CSV. The first line has the names of the columns, always in this order. No field contains a comma or a quote:

```
payment,order,amount,currency,settled
pay_1,A-1,19.99,EUR,2026-03-05T10:20:00Z
```

- Report amounts are in the main unit of the currency. EUR and USD have 2 decimals, JPY has none, and KWD has 3. Zeros at the end may be left out: `10.5` EUR is 1050. Convert exactly. Amounts such as 19.99 are not exact as floating-point numbers.
- For now, an order appears at most once in each source.
- `differences` compares both sources for one day. It returns one line for each order that does not match, and sorts the lines as plain text:
  - `"missing A-1"`: in the ledger, but not in the report.
  - `"extra A-1"`: in the report, but not in the ledger.
  - `"currency A-1 EUR USD"`: the currencies differ, ours first. Do not compare the amounts then.
  - `"amount A-1 1999 1899"`: the amounts differ, ours first, both in the smallest unit.

```java
List<String> differences(String day)
```

```python
def differences(self, day: str) -> list[str]
```
