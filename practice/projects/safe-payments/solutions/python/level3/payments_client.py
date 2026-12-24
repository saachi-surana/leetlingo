import hashlib
import json
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

MAX_REQUESTS = 3
DELAY_SECONDS = 0.02

class PaymentsClient:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def pay(self, order: str, cents: int) -> str | None:
        # The same order gives the same key, even after a restart.
        status, body = self._post("/payments", {"order": order, "cents": cents}, self._key("pay", order))
        if status == 409:
            return "mismatch"
        if status == 402:
            return "refused"
        return body.get("id")

    def refund(self, payment_id: str) -> bool:
        status, _ = self._post(f"/payments/{payment_id}/refund", {}, self._key("refund", payment_id))
        return status == 200

    @staticmethod
    def _key(action: str, name: str) -> str:
        """Header values must be plain text, so hash whatever the name contains."""
        return f"{action}-{hashlib.sha256(name.encode()).hexdigest()}"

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
                if e.code < 500 and e.code != 425:
                    return e.code, {}
            except OSError:
                pass  # the answer was lost; the key makes it safe to ask again
        return None, {}
