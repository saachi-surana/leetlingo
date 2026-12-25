- `book` reserves a space for a vehicle from `start` up to but not including `end`. It picks the smallest space that fits, then the first id, among spaces with no overlapping booking **and** that are not occupied at the time of the call when the booking starts at or before that time. It returns the space's id, or null if none is suitable, if `end` is not after `start`, or if `start` is before `time`. A vehicle may hold several bookings.
- `cancelBooking` removes the vehicle's booking that starts at `start` and returns whether there was one.
- `park` now respects bookings. If the vehicle has a booking for the current time and that space is empty, it gets that space. Otherwise it may only use a free space with no booking for anyone at the current time.
- `freeSpaces` returns how many spaces are empty and have no booking at the given time.

A vehicle parked without a booking may stay past the start of someone's booking; that driver is then treated as having no booking until the space is empty. Bookings end by themselves, whether or not they were used.

```java
String book(int time, String plate, String size, int start, int end)
boolean cancelBooking(String plate, int start)
int freeSpaces(int time)
```

```python
def book(self, time: int, plate: str, size: str, start: int, end: int) -> str | None
def cancel_booking(self, plate: str, start: int) -> bool
def free_spaces(self, time: int) -> int
```
