People are numbered 0 to `people - 1`, and each starts as a team of one. Each event is one of:

- `[1, a, b]`: the teams of a and b merge. Nothing happens if they are already one team.
- `[2, a]`: ask for the size of a's team.

Return the answers to the questions, in order. There are at most 100,000 people and 200,000 events.

Example: 4 people with `[[1,0,1],[2,0],[1,1,2],[2,0],[2,3]]` gives `[2, 3, 1]`.

```java
List<Integer> teamSizes(int people, List<List<Integer>> events)
```

```python
def team_sizes(people: int, events: list[list[int]]) -> list[int]
```
