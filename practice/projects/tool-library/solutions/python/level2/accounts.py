from members import Member

MAX_LATE_FEE = 2000
BLOCKED_FROM = 500


class Accounts:
    """What members owe, in cents."""

    def __init__(self) -> None:
        self._owed: dict[str, int] = {}

    def charge_late(self, member: Member, days: int, daily_fee: int) -> None:
        fee = min(days * daily_fee, MAX_LATE_FEE)
        if member.is_plus:
            fee //= 2
        self._owed[member.name] = self.owed_by(member.name) + fee

    def owed_by(self, name: str) -> int:
        return self._owed.get(name, 0)

    def pay(self, name: str, cents: int) -> int:
        """Returns what is still owed."""
        self._owed[name] = max(0, self.owed_by(name) - cents)
        return self._owed[name]

    def is_blocked(self, name: str) -> bool:
        return self.owed_by(name) >= BLOCKED_FROM
