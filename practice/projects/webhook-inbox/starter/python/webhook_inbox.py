class WebhookInbox:
    def __init__(self, base_url: str, secret: str) -> None:
        pass

    def receive(self, signature: str | None, body: str, now: int) -> int:
        raise NotImplementedError

    def status(self, parcel: str) -> str | None:
        raise NotImplementedError
