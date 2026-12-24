import json
from dataclasses import dataclass
from decimal import Decimal
from urllib.request import urlopen

DECIMALS = {"EUR": 2, "USD": 2, "JPY": 0, "KWD": 3}


@dataclass
class Payment:
    """An entry of our ledger or a row of the report, in the smallest unit of the currency."""

    order: str
    units: int
    currency: str


class LedgerMatch:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def differences(self, day: str) -> list[str]:
        report = {row.order: row for row in self._report(day)}
        lines = []
        for entry in self._ledger(day):
            row = report.pop(entry.order, None)
            lines += [f"missing {entry.order}"] if row is None else self._compare(entry, row)
        lines += [f"extra {order}" for order in report]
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
        return [Payment(e["order"], e["cents"], e["currency"]) for e in entries]

    def _report(self, day: str) -> list[Payment]:
        rows = []
        for line in self._get(f"/report?day={day}").splitlines()[1:]:
            _, order, amount, currency, settled = line.split(",")
            units = int(Decimal(amount).scaleb(DECIMALS[currency]))
            rows.append(Payment(order, units, currency))
        return rows

    def _get(self, path: str) -> str:
        with urlopen(self.base + path) as response:
            return response.read().decode()
