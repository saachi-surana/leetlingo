class Change:
    """Counts combinations of coins."""

    def __init__(self):
        self.memo = {}

    def ways(self, amount, coins):
        if amount == 0:
            return 1
        if amount < 0 or not coins:
            return 0
        if amount in self.memo:
            return self.memo[amount]
        result = self.ways(amount - coins[0], coins) + self.ways(amount, coins[1:])
        self.memo[amount] = result
        return result
