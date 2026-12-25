A quiz night keeps score. Players appear on the board with their first score.

You take over working code with bugs in it. Each level is a report from a user. Reproduce it first, find the cause, and then make the smallest change that repairs it. Do not rewrite the class: in a real team, others depend on it.

> Two of us have 500 points each. The board says that I am second and she is third! With small scores, ties work. I tried it with 5 points each, and we were both first.

**What should happen:** `rank` is 1 plus the number of players with *more* points, or null (None) for someone who is not on the board. `addScore` adds points, which may be negative, and returns the new total.

```java
int addScore(String player, int points)
Integer rank(String player)
List<String> top(int k)
boolean undo()
```

```python
def add_score(self, player: str, points: int) -> int
def rank(self, player: str) -> int | None
def top(self, k: int) -> list[str]
def undo(self) -> bool
```
