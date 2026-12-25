from dataclasses import dataclass, field

@dataclass
class Delivery:
    visible_at: int = 0
    count: int = 0

@dataclass
class Reader:
    """One consumer's place in one topic."""

    next: int = 0
    pending: dict[int, Delivery] = field(default_factory=dict)  # by offset
    dead: list[int] = field(default_factory=list)

@dataclass
class Topic:
    messages: dict[int, str] = field(default_factory=dict)  # by offset
    end: int = 0  # offset of the next message
    max_deliveries: int | None = None
    readers: dict[str, Reader] = field(default_factory=dict)

    def reader(self, consumer: str) -> Reader:
        return self.readers.setdefault(consumer, Reader())

    def first(self) -> int:
        return next(iter(self.messages), self.end)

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
        t.messages[t.end] = message
        t.end += 1
        return t.end - 1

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
        return t.messages.get(max(t.readers.get(consumer, Reader()).next, t.first()))

    @staticmethod
    def _advance(t: Topic, r: Reader) -> int | None:
        """Move past the next unread message and return its offset."""
        r.next = max(r.next, t.first())
        if r.next == t.end:
            return None
        r.next += 1
        return r.next - 1

    def lag(self, topic: str, consumer: str) -> int | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        r = t.readers.get(consumer, Reader())
        return t.end - max(r.next, t.first()) + len(r.pending)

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
        return [offset for offset, m in t.messages.items() if text in m]

    def seek(self, topic: str, consumer: str, offset: int) -> bool:
        t = self.topics.get(topic)
        if t is None or offset < 0:
            return False
        t.readers[consumer] = Reader(min(offset, t.end))
        return True

    def receive(self, time: int, topic: str, consumer: str, hide: int) -> str | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        r = t.reader(consumer)
        offset = self._redeliver(t, r, time)
        if offset is None:
            offset = self._advance(t, r)
        if offset is None:
            return None
        delivery = r.pending.setdefault(offset, Delivery())
        delivery.visible_at = time + hide
        delivery.count += 1
        return f"{offset}:{t.messages[offset]}"

    def ack(self, topic: str, consumer: str, offset: int) -> bool:
        t = self.topics.get(topic)
        if t is None or consumer not in t.readers:
            return False
        return t.readers[consumer].pending.pop(offset, None) is not None

    def pending(self, topic: str, consumer: str) -> list[int]:
        t = self.topics.get(topic)
        return sorted(t.readers[consumer].pending) if t and consumer in t.readers else []

    @staticmethod
    def _redeliver(t: Topic, r: Reader, time: int) -> int | None:
        """The lowest offset due again. Sets aside any that ran out of deliveries."""
        for offset in sorted(r.pending):
            delivery = r.pending[offset]
            if delivery.visible_at > time:
                continue
            if t.max_deliveries is None or delivery.count < t.max_deliveries:
                return offset
            del r.pending[offset]
            r.dead.append(offset)
        return None

    def set_max_deliveries(self, topic: str, times: int) -> bool:
        t = self.topics.get(topic)
        if t is None:
            return False
        t.max_deliveries = times
        return True

    def dead_letters(self, topic: str, consumer: str) -> list[str]:
        t = self.topics.get(topic)
        if t is None or consumer not in t.readers:
            return []
        return [f"{o}:{t.messages[o]}" for o in t.readers[consumer].dead]

    def revive(self, topic: str, consumer: str) -> int:
        t = self.topics.get(topic)
        if t is None or consumer not in t.readers:
            return 0
        r = t.readers[consumer]
        count = len(r.dead)
        r.pending.update((o, Delivery()) for o in r.dead)
        r.dead.clear()
        return count

    def trim(self, topic: str, offset: int) -> int | None:
        t = self.topics.get(topic)
        if t is None:
            return None
        before = len(t.messages)
        t.messages = {o: m for o, m in t.messages.items() if o >= offset}
        for r in t.readers.values():
            r.pending = {o: d for o, d in r.pending.items() if o >= offset}
            r.dead = [o for o in r.dead if o >= offset]
        return before - len(t.messages)
