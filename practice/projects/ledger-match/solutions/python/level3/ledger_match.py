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

    payment: str | None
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
        # A set, because several rows of an order can be extra.
        lines = {f"extra {r.order}" for r in settled if not any(r.belongs_to(e) for e in known)}
        for entry in today:
            parts = {r.payment: r for r in rows if r.belongs_to(entry)}
            lines.update(self._compare(entry, list(parts.values())))
        return sorted(lines)

    @staticmethod
    def _compare(entry: Payment, parts: list[Payment]) -> list[str]:
        if not parts:
            return [f"missing {entry.order}"]
        for part in parts:
            if part.currency != entry.currency:
                return [f"currency {entry.order} {entry.currency} {part.currency}"]
        total = sum(part.units for part in parts)
        return [] if total == entry.units else [f"amount {entry.order} {entry.units} {total}"]

    def _ledger(self, day: str) -> list[Payment]:
        entries = json.loads(self._get(f"/ledger?day={day}"))["entries"]
        return [Payment(None, e["order"], e["cents"], e["currency"], self._time(e["at"])) for e in entries]

    def _report(self, day: str) -> list[Payment]:
        rows = []
        for line in self._get(f"/report?day={day}").splitlines()[1:]:
            payment, order, amount, currency, settled = line.split(",")
            units = int(Decimal(amount).scaleb(DECIMALS[currency]))
            rows.append(Payment(payment, order, units, currency, self._time(settled)))
        return rows

    @staticmethod
    def _time(text: str) -> datetime:
        return datetime.fromisoformat(text.replace("Z", "+00:00"))

    def _get(self, path: str) -> str:
        with urlopen(self.base + path) as response:
            return response.read().decode()
