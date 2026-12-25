import hashlib
import hmac
import json

MAX_AGE_SECONDS = 300


class WebhookInbox:
    def __init__(self, base_url: str, secret: str) -> None:
        self.secret = secret.encode()
        self.statuses: dict[str, str] = {}
        self.fees: dict[str, int] = {}
        self.accepted: set[str] = set()

    def receive(self, signature: str | None, body: str, now: int) -> int:
        if not self._is_signed(signature, body, now):
            return 401
        try:
            event = json.loads(body)
        except ValueError:
            return 400
        if event["id"] in self.accepted:
            return 200
        parcel = event["parcel"]
        if event["type"] == "status":
            self.statuses[parcel] = event["status"]
        if event["type"] == "fee":
            self.fees[parcel] = self.owed(parcel) + event["cents"]
        self.accepted.add(event["id"])
        return 200

    def status(self, parcel: str) -> str | None:
        return self.statuses.get(parcel)

    def owed(self, parcel: str) -> int:
        return self.fees.get(parcel, 0)

    def _is_signed(self, header: str | None, body: str, now: int) -> bool:
        fields = [field.split("=", 1) for field in (header or "").split(",") if "=" in field]
        time = next((value for name, value in fields if name == "t"), None)
        if time is None or not time.isdecimal() or abs(now - int(time)) > MAX_AGE_SECONDS:
            return False
        wanted = hmac.new(self.secret, f"{time}.{body}".encode(), hashlib.sha256).hexdigest().encode()
        return any([hmac.compare_digest(wanted, value.encode()) for name, value in fields if name == "v1"])
