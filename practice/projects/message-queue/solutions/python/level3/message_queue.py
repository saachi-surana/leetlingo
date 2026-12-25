from dataclasses import dataclass, field

@dataclass
class Reader:
    """One consumer's place in one topic."""

    next: int = 0
    pending: dict[int, int] = field(default_factory=dict)  # offset -> visible again at

@dataclass
class Topic:
    messages: list[str] = field(default_factory=list)
    readers: dict[str, Reader] = field(default_factory=dict)

    def reader(self, consumer: str) -> Reader:
        return self.readers.setdefault(consumer, Reader())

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
        offset = self._advance(t, t.reader(consumer))
        return None if offset is None else t.messages[offset]

    def peek(self, topic: str, consumer: str) -> str | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        at = t.readers.get(consumer, Reader()).next
        return t.messages[at] if at < len(t.messages) else None

    @staticmethod
    def _advance(t: Topic, r: Reader) -> int | None:
        """Move past the next unread message and return its offset."""
        if r.next == len(t.messages):
            return None
        r.next += 1
        return r.next - 1

    def lag(self, topic: str, consumer: str) -> int | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        r = t.readers.get(consumer, Reader())
        return len(t.messages) - r.next + len(r.pending)

    def slowest(self, topic: str, n: int) -> list[str]:
        t = self.topics.get(topic)
        if t is None:
            return []
        ranked = sorted((-self.lag(topic, c), c) for c in t.readers)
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
        t.readers[consumer] = Reader(min(offset, len(t.messages)))
        return True

    def receive(self, time: int, topic: str, consumer: str, hide: int) -> str | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        r = t.reader(consumer)
        offset = min((o for o, visible in r.pending.items() if visible <= time), default=None)
        if offset is None:
            offset = self._advance(t, r)
        if offset is None:
            return None
        r.pending[offset] = time + hide
        return f"{offset}:{t.messages[offset]}"

    def ack(self, topic: str, consumer: str, offset: int) -> bool:
        t = self.topics.get(topic)
        if t is None or consumer not in t.readers:
            return False
        return t.readers[consumer].pending.pop(offset, None) is not None

    def pending(self, topic: str, consumer: str) -> list[int]:
        t = self.topics.get(topic)
        return sorted(t.readers[consumer].pending) if t and consumer in t.readers else []
