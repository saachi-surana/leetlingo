from dataclasses import dataclass, field

@dataclass
class Topic:
    messages: list[str] = field(default_factory=list)
    next: dict[str, int] = field(default_factory=dict)  # consumer -> next offset

class MessageQueue:
    def __init__(self) -> None:
        self.topics: dict[str, Topic] = {}

    def create_topic(self, topic: str) -> bool:
        if topic in self.topics:
            return False
        self.topics[topic] = Topic()
        return True

    def publish(self, topic: str, message: str) -> int | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        t.messages.append(message)
        return len(t.messages) - 1

    def poll(self, topic: str, consumer: str) -> str | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        at = t.next.setdefault(consumer, 0)
        if at == len(t.messages):
            return None
        t.next[consumer] += 1
        return t.messages[at]

    def peek(self, topic: str, consumer: str) -> str | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        at = t.next.get(consumer, 0)
        return t.messages[at] if at < len(t.messages) else None

    def lag(self, topic: str, consumer: str) -> int | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        return len(t.messages) - t.next.get(consumer, 0)

    def slowest(self, topic: str, n: int) -> list[str]:
        t = self.topics.get(topic)
        if t is None:
            return []
        ranked = sorted((-self.lag(topic, c), c) for c in t.next)
        return [f"{c}:{-lag}" for lag, c in ranked[:n]]

    def search(self, topic: str, text: str) -> list[int]:
        t = self.topics.get(topic)
        if t is None:
            return []
        return [i for i, m in enumerate(t.messages) if text in m]

    def seek(self, topic: str, consumer: str, offset: int) -> bool:
        t = self.topics.get(topic)
        if t is None or offset < 0:
            return False
        t.next[consumer] = min(offset, len(t.messages))
        return True
