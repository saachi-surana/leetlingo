Somebody who records a delivery can send it again later, with its correct signature. Parcelo itself also delivers an event again when it did not see your answer. The second delivery has the same event `id`, but a new time and signature.

- Answer 401 if `t` is more than **300** seconds before or after `now`. Exactly 300 is fine.
- An event whose `id` you have already accepted gets the answer 200, and changes nothing.
- A delivery that you answered with 401 or 400 was not accepted, so it does not use up the id.
- There is a second type of event: `{"id":"e2","type":"fee","parcel":"P1","cents":250}`. `owed` returns the sum of the fees of a parcel in cents, or 0 if there are none.

```java
int owed(String parcel)
```

```python
def owed(self, parcel: str) -> int
```
