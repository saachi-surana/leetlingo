An office books meeting rooms. Times are minutes since midnight, so 9:30 is 570.

You take over working code with bugs in it. Each level is a report from a user. Reproduce it first, find the cause, and then make the smallest change that repairs it. Do not rewrite the class: in a real team, others depend on it.

> Hi! I wanted Oak from 10:00 to 11:00. Somebody has it until 10:00, so it should be free, but I cannot book it. Oh, and yesterday two teams had the same room at once. One had booked the whole morning, and the other a short slot in the middle of a long one. Not sure if that is related.

**What should happen:** `book` returns true if the room is free for the whole time from `start` up to, but not including, `end`. It returns false if any part is taken, or if `start` is not before `end`.

```java
boolean book(String room, int start, int end, String who)
boolean cancel(String room, int start)
int minutesOf(String who)
List<String> schedule(String room)
```

```python
def book(self, room: str, start: int, end: int, who: str) -> bool
def cancel(self, room: str, start: int) -> bool
def minutes_of(self, who: str) -> int
def schedule(self, room: str) -> list[str]
```
