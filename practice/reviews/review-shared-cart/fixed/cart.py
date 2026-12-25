class Cart:
    """Holds the items one customer wants to buy."""

    def __init__(self):
        self.items = []

    def add(self, item):
        self.items.append(item)
        return len(self.items)

    def contents(self):
        return list(self.items)
