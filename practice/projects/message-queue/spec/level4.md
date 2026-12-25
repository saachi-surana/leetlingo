- `setMaxDeliveries` limits how often `receive` may hand one message to the same consumer. When a message's hiding time is over and it has already been delivered that many times, `receive` moves it to the consumer's dead letters instead of returning it, then keeps looking. There is no limit until this is called. It returns false for an unknown topic.
- `deadLetters` lists a consumer's dead letters in a topic as `"offset:message"`, in the order they were moved.
- `revive` makes all of a consumer's dead letters in a topic deliverable again at once, as if never delivered, and returns how many there were. They come back through `receive`, lowest offset first.
- `trim` removes every message in a topic with an offset below `offset` and returns how many were removed, or null for an unknown topic. Offsets of the rest do not change, and new messages continue the numbering. Removed messages also disappear from pending lists and dead letters. A consumer that had not reached them continues at the first one left.

Dead letters are not pending and do not count as lag. `seek` to a removed offset goes to the first message left, and also drops dead letters.

```java
boolean setMaxDeliveries(String topic, int times)
List<String> deadLetters(String topic, String consumer)
int revive(String topic, String consumer)
Integer trim(String topic, int offset)
```

```python
def set_max_deliveries(self, topic: str, times: int) -> bool
def dead_letters(self, topic: str, consumer: str) -> list[str]
def revive(self, topic: str, consumer: str) -> int
def trim(self, topic: str, offset: int) -> int | None
```
