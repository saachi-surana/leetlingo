A caterer delivers lunch to offices. An order has lines, such as 4 curries with the wishes "mild" and "no nuts" for 12.50 each. Methods that change something return false if there is no such order.

You take over working code with bugs in it. Each level is a report from a user. Reproduce it first, find the cause, and then make the smallest change that repairs it. Do not rewrite the class: in a real team, others depend on it.

> I repeated Monday's order for Tuesday, because they always eat the same. Then I raised the curries on Tuesday from 4 to 10. Now Monday's invoice is higher too, and Monday was already paid! It cannot be the repeating, though. I also took the soup off Tuesday's order, and Monday still has its soup.

**What should happen:** `repeat` makes a new order with the same company, lines and discount as an old one. It returns false if the old order does not exist, or the new id is taken. After that, the two orders have nothing to do with each other.

The other methods:

- `add` adds to a line with the same dish, wishes and price if there is one. Otherwise it starts a new line. The quantity must be at least 1.
- `changeQuantity` sets the quantity of every line with this dish. 0 removes them. It returns false if the order has no such dish.
- `total` is in cents. `invoice` has the lines in the order in which they were added.
- `kitchenList` adds up all orders.

```java
boolean open(String id, String company)
boolean add(String id, int quantity, String dish, List<String> wishes, String price)
boolean changeQuantity(String id, String dish, int quantity)
boolean repeat(String oldId, String newId)
boolean discount(String id, int percent)
Integer total(String id)
List<String> invoice(String id)
List<String> kitchenList()
```

```python
def open(self, id: str, company: str) -> bool
def add(self, id: str, quantity: int, dish: str, wishes: list[str], price: str) -> bool
def change_quantity(self, id: str, dish: str, quantity: int) -> bool
def repeat(self, old_id: str, new_id: str) -> bool
def discount(self, id: str, percent: int) -> bool
def total(self, id: str) -> int | None
def invoice(self, id: str) -> list[str]
def kitchen_list(self) -> list[str]
```
