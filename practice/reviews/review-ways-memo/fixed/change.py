class Change:
    """Counts combinations of coins."""

    def __init__(self):
        self.memo = {}

    def ways(self, amount, coins):
        if amount == 0:
            return 1
        if amount < 0 or not coins:
            return 0
        key = (amount, tuple(coins))
        if key in self.memo:
            return self.memo[key]
        result = self.ways(amount - coins[0], coins) + self.ways(amount, coins[1:])
        self.memo[key] = result
        return result
