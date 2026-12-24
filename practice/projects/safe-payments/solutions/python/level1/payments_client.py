import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen

class PaymentsClient:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def pay(self, order: str, cents: int) -> str | None:
        status, body = self._post("/payments", {"order": order, "cents": cents})
        if status == 402:
            return "refused"
        return body.get("id")

    def _post(self, path: str, body: dict) -> tuple[int, dict]:
        request = Request(self.base + path, json.dumps(body).encode(), {"Content-Type": "application/json"})
        try:
            with urlopen(request) as response:
                return response.status, json.load(response)
        except HTTPError as e:
            return e.code, {}
