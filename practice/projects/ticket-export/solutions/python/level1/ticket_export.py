import json
from urllib.parse import quote
from urllib.request import urlopen


class TicketExport:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def tickets(self) -> list[str]:
        # A later page has the newer version, so it may simply replace the earlier one.
        statuses: dict[int, str] = {}
        cursor = None
        while True:
            page = self._page(cursor)
            statuses.update((t["id"], t["status"]) for t in page["tickets"])
            if not page["more"]:
                break
            cursor = page["cursor"]
        return [f"{id}:{status}" for id, status in sorted(statuses.items())]

    def _page(self, cursor: str | None) -> dict:
        query = f"?cursor={quote(cursor, safe='')}" if cursor else ""
        with urlopen(f"{self.base}/tickets{query}") as response:
            return json.load(response)
