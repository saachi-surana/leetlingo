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
