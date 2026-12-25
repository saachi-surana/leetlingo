A company runs charging stations for electric cars. Every time is a number of minutes since Monday 0:00 **UTC**. The constructor gets how many minutes the local time of the station is ahead of UTC. A negative number means behind. Prices follow the local time.

You take over working code with bugs in it. Each level is a report from a user. Reproduce it first, find the cause, and then make the smallest change that repairs it. Do not rewrite the class: in a real team, others depend on it.

> I come home from the late shift, plug in at 1:00 at night and leave at 5:00. That should be the night price, 4.80, but I pay 9.60 every time. My neighbour has the same car. She plugs in at 23:00, leaves at 5:00 as well, and gets the night price for all of it. Support has sent me a new card, but that did not help.

**What should happen:** charging costs 4 cents a minute by day, and 2 cents a minute at night, from 22:00 up to 6:00. A car can charge for more than one night. `unplug` ends the visit and returns its price in cents, or null if the car is not plugged in. `owes` returns the sum of all visits of a car.

`plugIn` returns false if the car is already plugged in. `full` tells the station that the battery is full. It returns false if the car is not plugged in. From that minute on, the car pays nothing for charging.

```java
boolean plugIn(String car, int minute)
boolean full(String car, int minute)
Integer unplug(String car, int minute)
int owes(String car)
int minutesOn(int day)
```

```python
def plug_in(self, car: str, minute: int) -> bool
def full(self, car: str, minute: int) -> bool
def unplug(self, car: str, minute: int) -> int | None
def owes(self, car: str) -> int
def minutes_on(self, day: int) -> int
```
