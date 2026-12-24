class Expenses:
    """Tracks shared expenses for a group of friends."""

    def __init__(self) -> None:
        self.balances: dict[str, int] = {}

    def add_expense(self, payer: str, cents: int, shared: list[str]) -> bool:
        """Splits an expense evenly among the people who shared it."""
        if cents < 0 or not shared:
            return False
        share = round(cents / len(shared))
        self.balances[payer] = self.balances.get(payer, 0) + cents
        for person in shared:
            self.balances[person] = self.balances.get(person, 0) - share
        return True

    def balance(self, person: str) -> int:
        """Positive when the person is owed money."""
        return self.balances[person]

    def people(self) -> list[str]:
        """Everyone involved in at least one expense."""
        return list(self.balances)
