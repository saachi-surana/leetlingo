"""Asks the member service, which belongs to another team."""

import json
from dataclasses import dataclass
from urllib.error import HTTPError
from urllib.request import urlopen


@dataclass(frozen=True)
class Member:
    """A member as the member service knows them on one day."""

    name: str
    plan: str
    active: bool

    @property
    def is_plus(self) -> bool:
        return self.plan == "plus"

    @property
    def loan_days(self) -> int:
        """How many days a new loan lasts."""
        return 14 if self.is_plus else 7

    @property
    def max_loans(self) -> int:
        return 5 if self.is_plus else 2


class Members:
    def __init__(self, base: str) -> None:
        self._base = base
        # We promised to ask at most once a day about each member. None means unknown.
        self._answers: dict[str, Member | None] = {}
        self._answers_from = -1

    def find(self, name: str, day: int) -> Member | None:
        """The member as of this day, or None if there is no such member."""
        if day != self._answers_from:
            self._answers = {}
            self._answers_from = day
        if name not in self._answers:
            self._answers[name] = self._ask(name, day)
        return self._answers[name]

    def _ask(self, name: str, day: int) -> Member | None:
        try:
            with urlopen(f"{self._base}/members/{name}?day={day}") as response:
                body = json.load(response)
        except HTTPError as e:
            if e.code == 404:
                return None
            raise
        return Member(name, body["plan"], body["active"])
