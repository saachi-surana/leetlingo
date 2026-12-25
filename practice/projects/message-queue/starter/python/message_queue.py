class MessageQueue:
    def __init__(self) -> None:
        pass

    def create_topic(self, topic: str) -> bool:
        raise NotImplementedError

    def publish(self, topic: str, message: str) -> int | None:
        raise NotImplementedError

    def poll(self, topic: str, consumer: str) -> str | None:
        raise NotImplementedError

    def peek(self, topic: str, consumer: str) -> str | None:
        raise NotImplementedError
