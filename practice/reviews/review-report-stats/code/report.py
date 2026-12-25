class Report:
    """Calculates the summary line of a report."""

    def summary(self, amounts):
        # A generator avoids building a second list in memory.
        numbers = (int(a) for a in amounts)
        total = sum(numbers)
        largest = max(numbers, default=0)
        return [total, largest]
