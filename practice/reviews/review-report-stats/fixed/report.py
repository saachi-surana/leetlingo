class Report:
    """Calculates the summary line of a report."""

    def summary(self, amounts):
        numbers = [int(a) for a in amounts]
        total = sum(numbers)
        largest = max(numbers)
        return [total, largest]
