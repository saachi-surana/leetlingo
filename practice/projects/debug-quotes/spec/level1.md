A shop at a lake rents out kayaks and other things by the day. Days are numbered from the start of the year. A price is valid from its first day until a later price begins. Large groups get a discount.

You take over working code with bugs in it. Each level is a report from a user. Reproduce it first, find the cause, and then make the smallest change that repairs it. Do not rewrite the class: in a real team, others depend on it.

> I raised the price of the kayak from day 10 on. The quote for day 10 is right, but for day 12 I still get the old price. My colleague next to me asked for day 13 and got the new one, so it is probably my browser. I have cleared its memory twice, and it did not help. The new discount for groups does not arrive in my browser either.

**What should happen:** `quote` always follows the prices and discounts as they are now. It returns the price in cents for all people together on one day, or null if the product has no price yet on that day.

- `setPrice` sets the price for one person from this day on. If the product already has a price from exactly this day, the new one replaces it.
- `groupDiscount` gives a percentage off to groups of at least this many people. If several fit, the group gets the highest percentage. It is taken off the total, and the result is rounded to the nearest cent, half a cent up.
- `cheapestDay` returns the first day with the lowest quote, looking from the first to the last day given, both included. It is null if there is no price on any of them.
- `prices` lists the prices of a product by day.
- Working out a quote is slow in the real system, so quotes are remembered. That must stay. `workedOut` returns how many quotes were really worked out. It does not go up if somebody asks for the same quote again, and no price or discount was set in between.

```java
void setPrice(String product, int fromDay, int cents)
void groupDiscount(int minPeople, int percent)
Integer quote(String product, int day, int people)
Integer cheapestDay(String product, int firstDay, int lastDay, int people)
List<String> prices(String product)
int workedOut()
```

```python
def set_price(self, product: str, from_day: int, cents: int) -> None
def group_discount(self, min_people: int, percent: int) -> None
def quote(self, product: str, day: int, people: int) -> int | None
def cheapest_day(self, product: str, first_day: int, last_day: int, people: int) -> int | None
def prices(self, product: str) -> list[str]
def worked_out(self) -> int
```
