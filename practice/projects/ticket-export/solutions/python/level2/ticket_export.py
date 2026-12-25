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

    def _page(self, cursor: str | None) -> dict | None:
        """The page after this cursor, or None if it cannot be had."""
        query = f"?cursor={quote(cursor, safe='')}" if cursor else ""
        status, body = self._send(f"/tickets{query}")
        return body if status == 200 else None

    def _send(self, path: str) -> tuple[int, dict]:
        """Send with retries, and return the last answer."""
        sent = 0
        while True:
            sent += 1
            try:
                with urlopen(Request(self.base + path)) as response:
                    return response.status, json.load(response)
            except HTTPError as e:
                busy = e.code == 429
                if sent == MAX_REQUESTS or (not busy and e.code < 500):
                    return e.code, {}
                time.sleep(int(e.headers["Retry-After"]) if busy else DELAY_SECONDS)
