import json
import time
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import Request, urlopen

MAX_REQUESTS = 4
DELAY_SECONDS = 0.05


class TicketExport:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def tickets(self) -> list[str] | None:
        # A later page has the newer version, so it may simply replace the earlier one.
        statuses: dict[int, str] = {}
        cursor = None
        while True:
            page = self._page(cursor)
            if page is None:
                return None
            statuses.update((t["id"], t["status"]) for t in page["tickets"])
            if not page["more"]:
                break
            cursor = page["cursor"]
        return [f"{id}:{status}" for id, status in sorted(statuses.items())]

    def sync(self) -> int:
        status, body = self._send("/archive/checkpoint")
        if status != 200:
            return 0
        saved = cursor = body["cursor"]
        count = 0
        while True:
            page = self._page(cursor)
            if page is None:
                return count
            cursor = page["cursor"]
            if page["tickets"]:
                if not self._save(saved, cursor, page["tickets"]):
                    return count
                saved = cursor
                count += len(page["tickets"])
            if not page["more"]:
                return count

    def _save(self, after: str | None, cursor: str, tickets: list[dict]) -> bool:
        """True if the batch is in the archive, even if we only learn that from a conflict."""
        status, _ = self._send("/archive/batches", {"after": after, "cursor": cursor, "tickets": tickets})
        if status != 409:
            return status == 201
        status, body = self._send("/archive/checkpoint")
        return status == 200 and body["cursor"] == cursor

    def _page(self, cursor: str | None) -> dict | None:
        """The page after this cursor, or None if it cannot be had."""
        query = f"?cursor={quote(cursor, safe='')}" if cursor else ""
        status, body = self._send(f"/tickets{query}")
        return body if status == 200 else None

    def _send(self, path: str, body: dict | None = None) -> tuple[int, dict]:
        """Send with retries, and return the last answer."""
        data = None if body is None else json.dumps(body).encode()
        sent = 0
        while True:
            sent += 1
            try:
                with urlopen(Request(self.base + path, data, {"Content-Type": "application/json"})) as response:
                    return response.status, json.load(response)
            except HTTPError as e:
                busy = e.code == 429
                if sent == MAX_REQUESTS or (not busy and e.code < 500):
                    return e.code, {}
                time.sleep(int(e.headers["Retry-After"]) if busy else DELAY_SECONDS)
