"""Talks to the catalog service. Used by several teams, so do not change it."""

import json
from dataclasses import dataclass
from urllib.error import HTTPError
from urllib.request import Request, urlopen


@dataclass
class Reply:
    status: int
    etag: str | None  # None when the server sent none
    body: dict


class ApiClient:
    def __init__(self, base: str) -> None:
        self.base = base

    def get(self, path: str, headers: dict[str, str]) -> Reply:
        """Any answer counts as a reply, including errors. Raises only if there was no answer."""
        try:
            response = urlopen(Request(self.base + path, headers=headers))
        except HTTPError as e:
            response = e
        with response:
            text = response.read()
            return Reply(response.status, response.headers.get("ETag"), json.loads(text) if text else {})
