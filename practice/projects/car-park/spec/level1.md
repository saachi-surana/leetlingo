You are building the software for a car park. Vehicles and spaces come in three sizes: `small`, `medium` and `large`. A vehicle fits a space of its own size or bigger. `time` is in minutes and never decreases between calls.

- `addSpace` adds an empty space with an id. It returns false if the id is taken.
- `park` puts a vehicle in the smallest free space it fits, choosing the first id in alphabetical order among equals, and returns the space's id. It returns null if nothing fits or the vehicle is already parked.
- `leave` frees the vehicle's space and returns how many minutes it was parked, or null if it is not parked.
- `find` returns the space a vehicle is in, or null.

```java
boolean addSpace(String id, String size)
String park(int time, String plate, String size)
Integer leave(int time, String plate)
String find(String plate)
```

```python
def add_space(self, id: str, size: str) -> bool
def park(self, time: int, plate: str, size: str) -> str | None
def leave(self, time: int, plate: str) -> int | None
def find(self, plate: str) -> str | None
```
