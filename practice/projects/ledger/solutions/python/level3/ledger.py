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
class Account:
    id: str
    balance: int = 0
    moves: int = 0
    spent: dict[str, int] = field(default_factory=dict)
    holds: list[Hold] = field(default_factory=list)

    def available(self, time: int) -> int:
        return self.balance - sum(h.amount for h in self.holds if h.live_at(time))

class Ledger:
    def __init__(self) -> None:
        self.accounts: dict[str, Account] = {}
        self.holds: dict[str, Hold] = {}
        self.now = 0

    def open(self, id: str) -> bool:
        if id in self.accounts:
            return False
        self.accounts[id] = Account(id)
        return True

    def credit(self, id: str, amount: int) -> int | None:
        account = self.accounts.get(id)
        if account is None:
            return None
        account.balance += amount
        account.moves += 1
        return account.balance

    def debit(self, id: str, amount: int, category: str) -> int | None:
        account = self.accounts.get(id)
        if account is None or account.available(self.now) < amount:
            return None
        return self._spend(account, amount, category)

    def _spend(self, account: Account, amount: int, category: str) -> int:
        account.balance -= amount
        account.moves += 1
        account.spent[category] = account.spent.get(category, 0) + amount
        return account.balance

    def balance(self, id: str) -> int | None:
        account = self.accounts.get(id)
        return account.balance if account else None

    def top_categories(self, id: str, n: int) -> list[str]:
        account = self.accounts.get(id)
        if account is None:
            return []
        spent = account.spent
        ranked = sorted(spent.items(), key=lambda item: (-item[1], item[0]))
        return [f"{name}:{total}" for name, total in ranked[:n]]

    def most_active(self, n: int) -> list[str]:
        ranked = sorted(self.accounts.values(), key=lambda a: (-self._moves(a), a.id))
        return [a.id for a in ranked[:n]]

    @staticmethod
    def _moves(account: Account) -> int:
        return account.moves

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
        return self._spend(hold.account, hold.amount, category)

    def available(self, time: int, id: str) -> int | None:
        self.now = time
        account = self.accounts.get(id)
        return account.available(time) if account else None
