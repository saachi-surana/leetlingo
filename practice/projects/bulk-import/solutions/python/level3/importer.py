import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen

BATCH = 3

class Importer:
    def __init__(self, base_url: str) -> None:
        self.base = base_url
        self.token: str | None = None
        self.seen: set[str] = set()
        self.rejects: list[str] = []
        self.waiting: list[str] = []
        self.batch_size = BATCH

    def import_all(self, emails: list[str]) -> int:
        fresh = []
        for email in map(str.lower, emails):
            if email not in self.seen:
                self.seen.add(email)
                fresh.append(email)
        self.waiting += fresh
        return self.resume()

    def rejected(self) -> list[str]:
        return self.rejects

    def left(self) -> list[str]:
        return self.waiting

    def resume(self) -> int:
        created = 0
        while self.waiting:
            batch = self.waiting[: self.batch_size]
            status, body = self._post_batch(batch)
            if status == 413 and len(batch) > 1:
                self.batch_size = max(1, len(batch) // 2)
                continue
            if status >= 500:
                break
            created += self._read(status, body, batch)
            self.waiting = self.waiting[len(batch) :]
        return created

    def _post_batch(self, batch: list[str]) -> tuple[int, dict]:
        """Send one batch, logging in first or again as needed."""
        if self.token is None:
            self._login()
        status, body = self._post("/contacts", {"emails": batch})
        if status == 401:
            self._login()
            status, body = self._post("/contacts", {"emails": batch})
        return status, body

    def _read(self, status: int, body: dict, batch: list[str]) -> int:
        """Note the rejects of a finished batch and return how many were created."""
        if status != 200:
            raise RuntimeError(f"HTTP {status}")
        reasons = {row["email"]: row["reason"] for row in body["rejected"]}
        self.rejects += [f"{email}:{reasons[email]}" for email in batch if email in reasons]
        return body["created"]

    def _login(self) -> None:
        self.token = self._post("/token", {"client": "importer"})[1]["token"]

    def _post(self, path: str, body: dict) -> tuple[int, dict]:
        headers = {"Content-Type": "application/json", "Authorization": f"Bearer {self.token}"}
        try:
            with urlopen(Request(self.base + path, json.dumps(body).encode(), headers)) as response:
                return response.status, json.load(response)
        except HTTPError as e:
            return e.code, {}
