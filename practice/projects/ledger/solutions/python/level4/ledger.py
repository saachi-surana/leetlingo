from bisect import bisect_right
from dataclasses import dataclass, field

@dataclass
class Hold:
    account: "Account"
    amount: int
    expires: int
    captured: bool = False

    def live_at(self, time: int) -> bool:
        return not self.captured and time < self.expires

@dataclass
class Entry:
    """One credit (category is None) or debit."""

    account: "Account"
    amount: int
    category: str | None
    reversed: bool = False

@dataclass
class Account:
    id: str
    balance: int = 0
    holds: list[Hold] = field(default_factory=list)
    entries: list[Entry] = field(default_factory=list)
    history: list[tuple[int, int]] = field(default_factory=list)  # (time, balance)

    def available(self, time: int) -> int:
        return self.balance - sum(h.amount for h in self.holds if h.live_at(time))

class Ledger:
    def __init__(self) -> None:
        self.accounts: dict[str, Account] = {}
        self.holds: dict[str, Hold] = {}
        self.now = 0
        self.entries: list[Entry] = []

    def open(self, id: str) -> bool:
        if id in self.accounts:
            return False
        self.accounts[id] = Account(id)
        return True

    def credit(self, id: str, amount: int) -> int | None:
        return None if self.credit_at(self.now, id, amount) is None else self.balance(id)

    def debit(self, id: str, amount: int, category: str) -> int | None:
        return None if self.debit_at(self.now, id, amount, category) is None else self.balance(id)

    def balance(self, id: str) -> int | None:
        account = self.accounts.get(id)
        return account.balance if account else None

    def top_categories(self, id: str, n: int) -> list[str]:
        account = self.accounts.get(id)
        if account is None:
            return []
        spent: dict[str, int] = {}
        for e in account.entries:
            if not e.reversed and e.category is not None:
                spent[e.category] = spent.get(e.category, 0) + e.amount
        ranked = sorted(spent.items(), key=lambda item: (-item[1], item[0]))
        return [f"{name}:{total}" for name, total in ranked[:n]]

    def most_active(self, n: int) -> list[str]:
        ranked = sorted(self.accounts.values(), key=lambda a: (-self._moves(a), a.id))
        return [a.id for a in ranked[:n]]

    @staticmethod
    def _moves(account: Account) -> int:
        return sum(not e.reversed for e in account.entries)

    def place_hold(self, time: int, id: str, amount: int, ttl: int) -> str | None:
        self.now = time
        account = self.accounts.get(id)
        if account is None or account.available(time) < amount:
            return None
        hold = Hold(account, amount, time + ttl)
        account.holds.append(hold)
        hold_id = f"h{len(self.holds) + 1}"
        self.holds[hold_id] = hold
        return hold_id

    def capture(self, time: int, hold_id: str, category: str) -> int | None:
        self.now = time
        hold = self.holds.get(hold_id)
        if hold is None or not hold.live_at(time):
            return None
        hold.captured = True
        self._record(time, Entry(hold.account, hold.amount, category))
        return hold.account.balance

    def available(self, time: int, id: str) -> int | None:
        self.now = time
        account = self.accounts.get(id)
        return account.available(time) if account else None

    def credit_at(self, time: int, id: str, amount: int) -> str | None:
        self.now = time
        account = self.accounts.get(id)
        return self._record(time, Entry(account, amount, None)) if account else None

    def debit_at(self, time: int, id: str, amount: int, category: str) -> str | None:
        self.now = time
        account = self.accounts.get(id)
        if account is None or account.available(time) < amount:
            return None
        return self._record(time, Entry(account, amount, category))

    def reverse(self, time: int, entry_id: str) -> bool:
        self.now = time
        number = int(entry_id[1:]) if entry_id[1:].isdigit() else 0
        if not 1 <= number <= len(self.entries):
            return False
        entry = self.entries[number - 1]
        is_credit = entry.category is None
        if entry.reversed or (is_credit and entry.account.available(time) < entry.amount):
            return False
        entry.reversed = True
        self._move(time, entry.account, -entry.amount if is_credit else entry.amount)
        return True

    def balance_at(self, id: str, time: int) -> int | None:
        account = self.accounts.get(id)
        if account is None:
            return None
        i = bisect_right(account.history, time, key=lambda h: h[0])
        return account.history[i - 1][1] if i else 0

    def _record(self, time: int, entry: Entry) -> str:
        self.entries.append(entry)
        entry.account.entries.append(entry)
        self._move(time, entry.account, entry.amount if entry.category is None else -entry.amount)
        return f"e{len(self.entries)}"

    @staticmethod
    def _move(time: int, account: Account, delta: int) -> None:
        account.balance += delta
        account.history.append((time, account.balance))
