import json
import time
import uuid
from urllib.error import HTTPError
from urllib.request import Request, urlopen

MAX_REQUESTS = 3
DELAY_SECONDS = 0.02

class PaymentsClient:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def pay(self, order: str, cents: int) -> str | None:
        status, body = self._post("/payments", {"order": order, "cents": cents}, str(uuid.uuid4()))
        if status == 402:
            return "refused"
        return body.get("id")

    def _post(self, path: str, body: dict, key: str) -> tuple[int | None, dict]:
        """Send with retries. The status is None when every request failed."""
        headers = {"Content-Type": "application/json", "Idempotency-Key": key}
        for sent in range(MAX_REQUESTS):
            if sent:
                time.sleep(DELAY_SECONDS)
            try:
                with urlopen(Request(self.base + path, json.dumps(body).encode(), headers)) as response:
                    return response.status, json.load(response)
            except HTTPError as e:
                if e.code < 500:
                    return e.code, {}
            except OSError:
                pass  # the answer was lost; the key makes it safe to ask again
        return None, {}
