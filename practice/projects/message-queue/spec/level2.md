- `lag` returns how many messages in a topic the consumer has not read, or null for an unknown topic. A consumer that has never polled has read nothing.
- `slowest` lists the `n` consumers of a topic with the most lag as `"consumer:lag"`, most first, then by name. Only consumers that have polled that topic count, including those with no lag. It returns an empty list for an unknown topic.
- `search` returns the offsets of the messages in a topic that contain `text`, in order. Every message contains the empty string.
- `seek` moves a consumer so that the next message it reads is the one at `offset`. An offset past the end means up to date. It returns false for an unknown topic or a negative offset.

```java
Integer lag(String topic, String consumer)
List<String> slowest(String topic, int n)
List<Integer> search(String topic, String text)
boolean seek(String topic, String consumer, int offset)
```

```python
def lag(self, topic: str, consumer: str) -> int | None
def slowest(self, topic: str, n: int) -> list[str]
def search(self, topic: str, text: str) -> list[int]
def seek(self, topic: str, consumer: str, offset: int) -> bool
```
