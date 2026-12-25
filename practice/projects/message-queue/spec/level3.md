A consumer can crash after reading. Add a safer way to read. `time` is in seconds and never decreases between calls.

- `receive` hands the consumer a message and hides it from that consumer for `hide` seconds. First choice: the lowest offset that this consumer received earlier, has not acknowledged, and whose hiding time is over. Otherwise the next unread message, as `poll` would. It returns `"offset:message"`, or null if there is nothing.
- `ack` confirms that the consumer is done with an offset and returns true. It returns false unless that offset was received by this consumer and is still unacknowledged. An acknowledgement counts even if the hiding time is over.
- `pending` lists the offsets the consumer has received but not acknowledged, in order.

A message received at time `t` is hidden while `time < t + hide`. `poll` reads and acknowledges in one step and never returns a pending message. `lag` counts unread messages plus pending ones, and a consumer that has only used `receive` counts for `slowest`. `seek` drops the consumer's pending messages in that topic.

```java
String receive(int time, String topic, String consumer, int hide)
boolean ack(String topic, String consumer, int offset)
List<Integer> pending(String topic, String consumer)
```

```python
def receive(self, time: int, topic: str, consumer: str, hide: int) -> str | None
def ack(self, topic: str, consumer: str, offset: int) -> bool
def pending(self, topic: str, consumer: str) -> list[int]
```
