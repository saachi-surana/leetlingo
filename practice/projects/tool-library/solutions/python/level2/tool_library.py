import codes
from accounts import Accounts
from history import History
from loan_store import Loan, LoanStore
from members import Members

MAX_RENEWALS = 2


class ToolLibrary:
    """The front desk. Every method answers with a value or with one of the codes."""

    def __init__(self, base_url: str) -> None:
        # What a late day costs, by tool.
        self._daily_fees: dict[str, int] = {}
        self._copies: dict[str, int] = {}
        self._loans = LoanStore()
        self._accounts = Accounts()
        self._history = History()
        self._members = Members(base_url)

    def add_tool(self, tool: str, daily_fee: int) -> str:
        if tool in self._daily_fees:
            return codes.EXISTS
        self._daily_fees[tool] = daily_fee
        self._copies[tool] = 1
        return codes.OK

    def add_copies(self, tool: str, count: int) -> str:
        if tool not in self._daily_fees:
            return codes.NO_TOOL
        if count < 1:
            return codes.COUNT
        self._copies[tool] += count
        return codes.OK

    def borrow(self, name: str, tool: str, day: int) -> str:
        if tool not in self._daily_fees:
            return codes.NO_TOOL
        problem = self._check_member(name, day)
        if problem:
            return problem
        if not self._is_available(tool):
            return codes.TAKEN
        if self._loans.find(tool, name):
            return codes.HAS_IT
        member = self._members.find(name, day)
        if len(self._loans.of(name)) >= member.max_loans:
            return codes.LIMIT
        self._loans.save(Loan(tool, name, day + member.loan_days))
        self._history.add(tool, day, "borrow", name)
        return codes.OK

    def renew(self, name: str, tool: str, day: int) -> str:
        if tool not in self._daily_fees:
            return codes.NO_TOOL
        problem = self._check_member(name, day)
        if problem:
            return problem
        loan = self._loans.find(tool, name)
        if not loan:
            return codes.NOT_OUT
        if loan.days_late(day) > 0:
            return codes.OVERDUE
        if loan.renewals >= MAX_RENEWALS:
            return codes.LIMIT
        self._loans.save(loan.renewed(self._members.find(name, day).loan_days))
        self._history.add(tool, day, "renew", name)
        return codes.OK

    def give_back(self, tool: str, day: int) -> str:
        if tool not in self._daily_fees:
            return codes.NO_TOOL
        out = self._loans.of_tool(tool)
        if not out:
            return codes.NOT_OUT
        if len(out) > 1:
            return codes.WHICH
        return self._close(out[0], day)

    def give_back_from(self, name: str, tool: str, day: int) -> str:
        if tool not in self._daily_fees:
            return codes.NO_TOOL
        loan = self._loans.find(tool, name)
        return self._close(loan, day) if loan else codes.NOT_OUT

    def _close(self, loan: Loan, day: int) -> str:
        late = loan.days_late(day)
        if late > 0:
            self._accounts.charge_late(self._members.find(loan.member, day), late, self._daily_fees[loan.tool])
        self._loans.remove(loan)
        self._history.add(loan.tool, day, "return", loan.member)
        return codes.OK

    def available(self) -> list[str]:
        """Tools that somebody could take home now."""
        return [tool for tool in sorted(self._daily_fees) if self._is_available(tool)]

    def _is_available(self, tool: str) -> bool:
        return len(self._loans.of_tool(tool)) < self._copies[tool]

    def overdue(self, day: int) -> list[str]:
        """Loans past their due day, the latest first, as "tool member days"."""
        late = [loan for loan in self._loans.all() if loan.days_late(day) > 0]
        late.sort(key=lambda loan: -loan.days_late(day))
        return [f"{loan.tool} {loan.member} {loan.days_late(day)}" for loan in late]

    def owes(self, name: str) -> int:
        return self._accounts.owed_by(name)

    def pay(self, name: str, cents: int) -> int:
        return self._accounts.pay(name, cents)

    def history(self, tool: str) -> list[str]:
        return self._history.of(tool)

    def _check_member(self, name: str, day: int) -> str | None:
        """Why this member may not borrow now, or None if there is no reason."""
        member = self._members.find(name, day)
        if member is None:
            return codes.NO_MEMBER
        if not member.active:
            return codes.INACTIVE
        if self._accounts.is_blocked(name):
            return codes.OWES
        return None
