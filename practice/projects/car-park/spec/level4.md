- `parkOrWait` is `park`, but if no space is available the vehicle joins the end of the waiting list and null is returned. A vehicle that is already parked or waiting is not added again.
- Whenever a vehicle leaves, waiting vehicles are let in at that moment: go through the list from the front and park every vehicle that now has a space under the rules of `park`. Vehicles that do not fit keep their place and do not hold up those behind them.
- `waiting` lists the plates on the waiting list, in order.
- `stopWaiting` takes a vehicle off the list and returns whether it was on it.
- `moveTo` moves a parked vehicle to a given space that is empty, fits, and has no booking at that time by anyone else, and returns true; otherwise it changes nothing and returns false. The stay continues, and the whole stay is charged at the rate of the space it ends in. The space left behind can let waiting vehicles in, like any departure.
- `visits` lists a vehicle's completed stays as `"space:minutes"`, oldest first, naming the space it ended in.

Calling `park` successfully for a waiting vehicle takes it off the list. A new space added with `addSpace` does not let anyone in by itself.

```java
String parkOrWait(int time, String plate, String size)
List<String> waiting()
boolean stopWaiting(String plate)
boolean moveTo(int time, String plate, String space)
List<String> visits(String plate)
```

```python
def park_or_wait(self, time: int, plate: str, size: str) -> str | None
def waiting(self) -> list[str]
def stop_waiting(self, plate: str) -> bool
def move_to(self, time: int, plate: str, space: str) -> bool
def visits(self, plate: str) -> list[str]
```
