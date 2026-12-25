from dataclasses import dataclass, replace


@dataclass(frozen=True)
class Loan:
    """One tool in the hands of one member."""

    tool: str
    member: str
    due: int
    renewals: int = 0

    def days_late(self, day: int) -> int:
        """0 on the due day and before it."""
        return max(0, day - self.due)

    def renewed(self, days: int) -> "Loan":
        return replace(self, due=self.due + days, renewals=self.renewals + 1)


class LoanStore:
    """The loans that are open now."""

    def __init__(self) -> None:
        self._loans: dict[str, Loan] = {}

    def find(self, tool: str) -> Loan | None:
        """None if the tool is not out."""
        return self._loans.get(tool)

    def save(self, loan: Loan) -> None:
        self._loans[loan.tool] = loan

    def remove(self, loan: Loan) -> None:
        del self._loans[loan.tool]

    def of(self, member: str) -> list[Loan]:
        return [loan for loan in self._loans.values() if loan.member == member]

    def all(self) -> list[Loan]:
        """In the order of the tools."""
        return [self._loans[key] for key in sorted(self._loans)]
