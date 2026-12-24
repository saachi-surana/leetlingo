import json
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

MAX_REQUESTS = 3
DELAY_SECONDS = 0.02


class RefundDesk:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def refund(self, reference: str, payment_id: str, cents: int) -> str:
        if cents <= 0:
            return "invalid"
        status, payment = self._send(f"/payments/{payment_id}")
        if status == 404:
            return "unknown"
        if status != 200:
            return "pending"
        result = self._refund_once(reference, payment, cents)
        if result != "refunded":
            return result
        return "refunded" if self._note_once(reference, payment, cents) else "pending"

    def note_lines(self, payment_id: str, reference: str) -> list[int] | None:
        for note in self._notes(payment_id):
            if note["reference"] == reference:
                return [line["cents"] for line in note["lines"]]
        return None

    def _refund_once(self, reference: str, payment: dict, cents: int) -> str:
        # Look for our own refund first: it is part of what is no longer left.
        for r in payment["refunds"]:
            if r["reference"] == reference:
                return "refunded" if r["cents"] == cents else "mismatch"
        if cents > payment["cents"] - sum(r["cents"] for r in payment["refunds"]):
            return "too much"
        status, _ = self._send(f"/payments/{payment['id']}/refunds", {"reference": reference, "cents": cents})
        return {201: "refunded", 409: "mismatch"}.get(status, "pending")

    def _note_once(self, reference: str, payment: dict, cents: int) -> bool:
        """The service would save a repeated note twice, so look before each attempt."""
        for sent in range(MAX_REQUESTS):
            if sent:
                time.sleep(DELAY_SECONDS)
            notes = self._notes(payment["id"])
            if notes is None:
                return False
            if any(n["reference"] == reference for n in notes):
                return True
            lines = self._split(cents, payment["lines"], notes)
            status, _ = self._request("/notes", {"reference": reference, "payment": payment["id"], "cents": cents, "lines": lines})
            if status == 201:
                return True
        return False

    @staticmethod
    def _split(cents: int, lines: list[dict], notes: list[dict]) -> list[dict]:
        """Split in proportion to what is left on each line. No part can be more than that."""
        left = [line["cents"] - sum(n["lines"][i]["cents"] for n in notes) for i, line in enumerate(lines)]
        total = sum(left)
        parts = [cents * n // total for n in left]
        # sorted() is stable, so the earlier line wins a tie.
        by_fraction = sorted(range(len(left)), key=lambda i: cents * left[i] % total, reverse=True)
        for i in by_fraction[: cents - sum(parts)]:
            parts[i] += 1
        return [{"name": line["name"], "cents": part} for line, part in zip(lines, parts)]

    def _notes(self, payment_id: str) -> list[dict] | None:
        """All notes of a payment, or None if they cannot be read."""
        status, body = self._send(f"/notes?payment={payment_id}")
        return body["notes"] if status == 200 else None

    def _send(self, path: str, body: dict | None = None) -> tuple[int, dict]:
        """Send with retries, and return the last answer. Only for requests that are safe to repeat."""
        for sent in range(MAX_REQUESTS):
            if sent:
                time.sleep(DELAY_SECONDS)
            status, answer = self._request(path, body)
            if status < 500:
                break
        return status, answer

    def _request(self, path: str, body: dict | None = None) -> tuple[int, dict]:
        data = None if body is None else json.dumps(body).encode()
        try:
            with urlopen(Request(self.base + path, data, {"Content-Type": "application/json"})) as response:
                return response.status, json.load(response)
        except HTTPError as e:
            return e.code, {}
