Meetings are written `"HH:MM-HH:MM"` with the start before the end. They come in any order and may overlap. Return the gaps between 09:00 and 17:00 with no meeting, in order and in the same format. Ignore anything outside those hours, and do not return empty gaps.

Example: `["13:00-14:00", "09:00-10:30"]` gives `["10:30-13:00", "14:00-17:00"]`.

```java
List<String> freeTime(List<String> meetings)
```

```python
def free_time(meetings: list[str]) -> list[str]
```
