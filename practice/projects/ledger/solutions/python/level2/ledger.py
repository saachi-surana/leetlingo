from dataclasses import dataclass, field

@dataclass
class Account:
    id: str
    balance: int = 0
    moves: int = 0
    spent: dict[str, int] = field(default_factory=dict)

class Ledger:
    def __init__(self) -> None:
        self.accounts: dict[str, Account] = {}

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
        if account is None or account.balance < amount:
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
