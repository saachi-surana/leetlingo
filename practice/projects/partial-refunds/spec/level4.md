Accounting wants to know which lines of the sale a refund belongs to. `GET /payments/{id}` also returns the lines. Their amounts add up to the amount of the payment:

```json
{ "id": "p2", "cents": 3000, "refunds": [], "lines": [{ "name": "mug", "cents": 1000 }, { "name": "tea", "cents": 2000 }] }
```

Send `lines` with each note, in the same form and order, with one entry for every line of the payment, even if its part is 0. `GET /notes` returns them too, and from now on every note has them.

Split the amount in proportion to what is **left** on each line: its amount, minus its parts in the earlier notes of this payment.

- Round each part down to whole cents.
- Hand out the cents that remain one by one, to the lines with the largest cut-off fractions. If fractions are equal, the earlier line comes first.
- The parts then add up to the refund exactly, and no line ever gets back more than it cost.
- Compare the fractions exactly, without floating point. Payments go up to 200,000,000 cents.

For example, 100 split over three lines with 1000 left on each gives 34, 33 and 33.

`noteLines` returns the parts in the note with this reference, or null if there is no such note.

```java
List<Integer> noteLines(String paymentId, String reference)
```

```python
def note_lines(self, payment_id: str, reference: str) -> list[int] | None
```
