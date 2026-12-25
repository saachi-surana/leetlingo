import json
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal
from urllib.request import urlopen

DECIMALS = {"EUR": 2, "USD": 2, "JPY": 0, "KWD": 3}
WINDOW = timedelta(hours=2)


@dataclass
class Payment:
    """An entry of our ledger or a row of the report, in the smallest unit of the currency."""

    order: str
    units: int
    currency: str
    at: datetime

    def belongs_to(self, entry: "Payment") -> bool:
        return self.order == entry.order and timedelta(0) <= self.at - entry.at <= WINDOW


class LedgerMatch:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def differences(self, day: str) -> list[str]:
        before, after = (str(date.fromisoformat(day) + timedelta(days=n)) for n in (-1, 1))
        today = self._ledger(day)
        known = today + self._ledger(before)
        settled = self._report(day)
        rows = settled + self._report(after)
        lines = []
        for entry in today:
            row = next((r for r in rows if r.belongs_to(entry)), None)
            lines += [f"missing {entry.order}"] if row is None else self._compare(entry, row)
        lines += [f"extra {r.order}" for r in settled if not any(r.belongs_to(e) for e in known)]
        return sorted(lines)

    @staticmethod
    def _compare(entry: Payment, row: Payment) -> list[str]:
        if entry.currency != row.currency:
            return [f"currency {entry.order} {entry.currency} {row.currency}"]
        if entry.units != row.units:
            return [f"amount {entry.order} {entry.units} {row.units}"]
        return []

    def _ledger(self, day: str) -> list[Payment]:
        entries = json.loads(self._get(f"/ledger?day={day}"))["entries"]
        return [Payment(e["order"], e["cents"], e["currency"], self._time(e["at"])) for e in entries]

    def _report(self, day: str) -> list[Payment]:
        rows = []
        for line in self._get(f"/report?day={day}").splitlines()[1:]:
            _, order, amount, currency, settled = line.split(",")
            units = int(Decimal(amount).scaleb(DECIMALS[currency]))
            rows.append(Payment(order, units, currency, self._time(settled)))
        return rows

    @staticmethod
    def _time(text: str) -> datetime:
        return datetime.fromisoformat(text.replace("Z", "+00:00"))

    def _get(self, path: str) -> str:
        with urlopen(self.base + path) as response:
            return response.read().decode()
