You are building a small message queue. Producers publish to named topics. Consumers read each topic from the start at their own pace, and reading does not remove anything.

- `createTopic` returns false if the topic exists.
- `publish` appends a message to a topic and returns its offset: 0 for the first message, then 1, 2 and so on. It returns null for an unknown topic.
- `poll` returns the next message the consumer has not read from the topic, and moves the consumer past it. It returns null for an unknown topic or when the consumer is up to date. A consumer exists as soon as it polls.
- `peek` returns what `poll` would, without moving.

```java
boolean createTopic(String topic)
Integer publish(String topic, String message)
String poll(String topic, String consumer)
String peek(String topic, String consumer)
```

```python
def create_topic(self, topic: str) -> bool
def publish(self, topic: str, message: str) -> int | None
def poll(self, topic: str, consumer: str) -> str | None
def peek(self, topic: str, consumer: str) -> str | None
```
