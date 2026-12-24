import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen

BATCH = 3

class Importer:
    def __init__(self, base_url: str) -> None:
        self.base = base_url
        self.token: str | None = None

    def import_all(self, emails: list[str]) -> int:
        return sum(self._send(emails[i : i + BATCH]) for i in range(0, len(emails), BATCH))

    def _send(self, batch: list[str]) -> int:
        if self.token is None:
            self._login()
        status, body = self._post("/contacts", {"emails": batch})
        if status != 200:
            raise RuntimeError(f"HTTP {status}")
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
