import json
import time
from dataclasses import dataclass, field
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import urlopen

MAX_REQUESTS = 3


class Failed(Exception):
    def __init__(self, status: int) -> None:
        super().__init__(status)
        self.status = status


@dataclass
class Copy:
    parts: dict[str, dict] = field(default_factory=dict)
    notes: dict[str, str] = field(default_factory=dict)  # only for these parts
    token: str | None = None


class PartsSync:
    def __init__(self, base_url: str) -> None:
        self.base = base_url
        self.copy = Copy()

    def import_all(self) -> int | None:
        try:
            return self._import(self.copy)
        except Failed:
            return None

    def sync(self) -> int | None:
        try:
            return self._sync(self.copy)
        except Failed:
            return None

    def preview(self) -> list[str] | None:
        # The parts themselves are never modified, only replaced, so a shallow copy is enough.
        end = Copy(dict(self.copy.parts), dict(self.copy.notes), self.copy.token)
        try:
            self._sync(end)
        except Failed:
            return None
        before, after = self.copy.parts, end.parts
        result = []
        for sku in sorted(before.keys() | after.keys()):
            if sku not in before:
                result.append(f"add {sku}")
            elif sku not in after:
                result.append(f"remove {sku}")
            elif before[sku] != after[sku]:
                result.append(f"change {sku}")
        return result

    def parts(self) -> list[str]:
        return [f"{sku}:{p['name']}:{p['price']}" for sku, p in sorted(self.copy.parts.items())]

    def note(self, sku: str, text: str) -> bool:
        if sku not in self.copy.parts:
            return False
        self.copy.notes[sku] = text
        return True

    def notes(self) -> list[str]:
        return [f"{sku}:{text}" for sku, text in sorted(self.copy.notes.items())]

    def _import(self, copy: Copy) -> int:
        """Changes the copy only after the last page has arrived."""
        parts = {}
        page = self._get("/parts")
        token = page["token"]  # later tokens would skip changes to pages we have already read
        while True:
            parts.update((p["sku"], p) for p in page["parts"])
            if page["next"] is None:
                break
            page = self._get(f"/parts?cursor={quote(page['next'], safe='')}")
        copy.parts, copy.token = parts, token
        copy.notes = {sku: text for sku, text in copy.notes.items() if sku in parts}
        return len(parts)

    def _sync(self, copy: Copy) -> int:
        if copy.token is None:
            return self._import(copy)
        count = 0
        while True:
            try:
                page = self._get(f"/changes?since={quote(copy.token, safe='')}")
            except Failed as e:
                if e.status == 410:
                    return self._import(copy)
                raise
            for change in page["changes"]:
                if change["type"] == "delete":
                    copy.parts.pop(change["sku"], None)
                    copy.notes.pop(change["sku"], None)
                else:
                    copy.parts[change["part"]["sku"]] = change["part"]
            copy.token = page["token"]
            count += len(page["changes"])
            if not page["more"]:
                return count

    def _get(self, path: str) -> dict:
        sent = 0
        while True:
            sent += 1
            try:
                with urlopen(self.base + path) as response:
                    return json.load(response)
            except HTTPError as e:
                if e.code != 429 or sent == MAX_REQUESTS:
                    raise Failed(e.code) from e
                time.sleep(int(e.headers["Retry-After"]))
