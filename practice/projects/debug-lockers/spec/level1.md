A station has parcel lockers of three sizes, `S`, `M` and `L`. Couriers drop off parcels, and customers pick them up. The constructor gets the number of lockers of each size. The lockers are numbered from 1: first all small ones, then the medium ones, then the large ones.

You take over working code in several files, with bugs in it. `Station` is the class that everybody calls. Each level is a report from a user or a colleague. Reproduce it first, find the cause, and then make the smallest change that repairs it. Keep the methods of `Station` as they are: others depend on them.

> Hi, Support here. Something is odd at the turn of the year. A parcel came on 27 December and was picked up on 4 January, and the customer paid nothing. It was not on the list for the removal tour either. Then the opposite: a parcel came on 30 December, and on the next morning it was already on the list! The driver nearly took it away. I checked November and the end of February, and all of that was right.

**What should happen:** a parcel can be picked up for free until the end of the third day after the day of the drop-off. A parcel from 27 December, at any time of the day, is free until 30 December at 23:59. After that, each calendar day that has begun costs 150 cents, up to 900 cents in total. So a pick-up at 0:01 on 31 December costs 150.

- `dropOff` returns the number of the locker. It takes the free locker with the lowest number in the smallest size that fits. If all lockers of that size are taken, it tries the larger sizes. It returns null if no locker is free, if the door jams, or if a parcel with this id is already here.
- `pickUp` returns the late fee in cents. It returns null, and changes nothing, if the parcel is not here or this person may not have it.
- `overdue` returns the ids of all parcels whose free time is over, in alphabetical order.
- `locker` returns where a parcel is, or null. `free` returns how many lockers of exactly this size are free.
- The customer of a parcel and the helpers may pick it up. `addHelper` names a helper for all later parcels of a customer, and `allow` names one for a single parcel. `allow` returns false if the parcel is not here.
- `jamNextDoor` and `duringNextOpening` only simulate the world outside, for the tests. The next level explains them.

Times look like `2030-12-27T18:05`, and are all local.

```java
Station(int small, int medium, int large)
Integer dropOff(String parcel, String customer, String size, String time)
Integer pickUp(String parcel, String person, String time)
List<String> overdue(String time)
Integer locker(String parcel)
int free(String size)
void addHelper(String customer, String person)
boolean allow(String parcel, String person)
void jamNextDoor()
void duringNextOpening(String parcel, String customer, String size, String time)
```

```python
def __init__(self, small: int, medium: int, large: int) -> None
def drop_off(self, parcel: str, customer: str, size: str, time: str) -> int | None
def pick_up(self, parcel: str, person: str, time: str) -> int | None
def overdue(self, time: str) -> list[str]
def locker(self, parcel: str) -> int | None
def free(self, size: str) -> int
def add_helper(self, customer: str, person: str) -> None
def allow(self, parcel: str, person: str) -> bool
def jam_next_door(self) -> None
def during_next_opening(self, parcel: str, customer: str, size: str, time: str) -> None
```
