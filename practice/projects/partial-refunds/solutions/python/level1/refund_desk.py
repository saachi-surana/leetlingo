import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen


class RefundDesk:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def refund(self, reference: str, payment_id: str, cents: int) -> str:
        if cents <= 0:
            return "invalid"
        status, payment = self._request(f"/payments/{payment_id}")
        if status == 404:
            return "unknown"
        if cents > payment["cents"] - sum(r["cents"] for r in payment["refunds"]):
            return "too much"
        status, _ = self._request(f"/payments/{payment_id}/refunds", {"reference": reference, "cents": cents})
        if status != 201:
            raise RuntimeError(f"HTTP {status}")
        return "refunded"

    def _request(self, path: str, body: dict | None = None) -> tuple[int, dict]:
        data = None if body is None else json.dumps(body).encode()
        try:
            with urlopen(Request(self.base + path, data, {"Content-Type": "application/json"})) as response:
                return response.status, json.load(response)
        except HTTPError as e:
            return e.code, {}
