from dataclasses import dataclass

@dataclass
class Expense:
    payer: str
    cents: int
    shared: list[str]

    def shares(self) -> list[tuple[str, int]]:
        """The first people in the list carry the cents that do not divide evenly."""
        each, extra = divmod(self.cents, len(self.shared))
        return [(person, each + (i < extra)) for i, person in enumerate(self.shared)]

class Expenses:
    """Tracks shared expenses for a group of friends."""

    def __init__(self) -> None:
        self.expenses: list[Expense] = []

    def add_expense(self, payer: str, cents: int, shared: list[str]) -> bool:
        if cents < 1 or not shared or len(set(shared)) < len(shared):
            return False
        self.expenses.append(Expense(payer, cents, list(shared)))
        return True

    def balance(self, person: str) -> int:
        return self._balances().get(person, 0)

    def people(self) -> list[str]:
        return sorted(self._balances())

    def _balances(self) -> dict[str, int]:
        out: dict[str, int] = {}
        for e in self.expenses:
            out[e.payer] = out.get(e.payer, 0) + e.cents
            for person, share in e.shares():
                out[person] = out.get(person, 0) - share
        return out

    def settle(self) -> list[str]:
        left = self._balances()
        payments = []
        while any(left.values()):
            payer = min(left, key=lambda p: (left[p], p))
            receiver = min(left, key=lambda p: (-left[p], p))
            amount = min(-left[payer], left[receiver])
            payments.append(f"{payer}>{receiver}:{amount}")
            left[payer] += amount
            left[receiver] -= amount
        return payments

    def undo(self) -> bool:
        if not self.expenses:
            return False
        self.expenses.pop()
        return True

    def spent(self, person: str) -> int:
        return sum(share for e in self.expenses for p, share in e.shares() if p == person)
