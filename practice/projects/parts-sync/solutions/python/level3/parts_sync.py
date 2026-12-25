import json
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import urlopen


class PartsSync:
    def __init__(self, base_url: str) -> None:
        self.base = base_url
        self.copy: dict[str, dict] = {}
        self.token: str | None = None
        self.texts: dict[str, str] = {}  # only for parts in the copy

    def import_all(self) -> int:
        parts = {}
        page = self._get("/parts")
        token = page["token"]  # later tokens would skip changes to pages we have already read
        while True:
            parts.update((p["sku"], p) for p in page["parts"])
            if page["next"] is None:
                break
            page = self._get(f"/parts?cursor={quote(page['next'], safe='')}")
        self.copy, self.token = parts, token
        self.texts = {sku: text for sku, text in self.texts.items() if sku in parts}
        return len(parts)

    def sync(self) -> int:
        if self.token is None:
            return self.import_all()
        count = 0
        while True:
            page = self._get(f"/changes?since={quote(self.token, safe='')}")
            if page is None:
                return self.import_all()
            for change in page["changes"]:
                if change["type"] == "delete":
                    self.copy.pop(change["sku"], None)
                    self.texts.pop(change["sku"], None)
                else:
                    self.copy[change["part"]["sku"]] = change["part"]
            self.token = page["token"]
            count += len(page["changes"])
            if not page["more"]:
                return count

    def parts(self) -> list[str]:
        return [f"{sku}:{p['name']}:{p['price']}" for sku, p in sorted(self.copy.items())]

    def note(self, sku: str, text: str) -> bool:
        if sku not in self.copy:
            return False
        self.texts[sku] = text
        return True

    def notes(self) -> list[str]:
        return [f"{sku}:{text}" for sku, text in sorted(self.texts.items())]

    def _get(self, path: str) -> dict | None:
        """The answer, or None if the token has expired."""
        try:
            with urlopen(self.base + path) as response:
                return json.load(response)
        except HTTPError as e:
            if e.code == 410:
                return None
            raise
