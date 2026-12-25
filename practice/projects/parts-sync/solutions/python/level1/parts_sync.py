import json
from urllib.parse import quote
from urllib.request import urlopen


class PartsSync:
    def __init__(self, base_url: str) -> None:
        self.base = base_url
        self.copy: dict[str, dict] = {}

    def import_all(self) -> int:
        parts = {}
        cursor = None
        while True:
            page = self._get("/parts" if cursor is None else f"/parts?cursor={quote(cursor, safe='')}")
            parts.update((p["sku"], p) for p in page["parts"])
            cursor = page["next"]
            if cursor is None:
                break
        self.copy = parts
        return len(parts)

    def parts(self) -> list[str]:
        return [f"{sku}:{p['name']}:{p['price']}" for sku, p in sorted(self.copy.items())]

    def _get(self, path: str) -> dict:
        with urlopen(self.base + path) as response:
            return json.load(response)
