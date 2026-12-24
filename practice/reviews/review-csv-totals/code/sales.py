class Sales:
    """Totals per region."""

    def by_region(self, lines):
        totals = {}
        for number, line in enumerate(lines, 1):
            region, separator, amount = line.partition(",")
            if not separator or not region:
                raise ValueError(f"line {number}: expected region,amount")
            try:
                value = int(amount)
            except ValueError:
                raise ValueError(f"line {number}: {amount!r} is not a whole number") from None
            totals[region] = totals.get(region, 0) + value
        return totals
