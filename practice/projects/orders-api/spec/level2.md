`GET /orders?customer={name}` returns one page of orders, and `nextCursor` when there are more:

```json
{ "orders": [ ... ], "nextCursor": "c2" }
```

Ask for the next page by adding `&cursor=c2`. The last page has no `nextCursor`, or a null one. A page can be empty and still have a next page.

- `customerTotal` returns the total of all the customer's orders, except those whose status is `"cancelled"`. It is 0 for a customer with no orders.
- `largestOrders` returns the ids of the customer's `n` largest orders that are not cancelled, by total, largest first, then by id.
- Names can contain `&` and spaces.

```java
int customerTotal(String customer)
List<String> largestOrders(String customer, int n)
```

```python
def customer_total(self, customer: str) -> int
def largest_orders(self, customer: str, n: int) -> list[str]
```
