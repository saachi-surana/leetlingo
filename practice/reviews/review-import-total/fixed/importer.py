class Importer:
    """Reads amounts from an uploaded file."""

    def total(self, rows):
        total = 0
        for number, row in enumerate(rows, 1):
            try:
                total += int(row)
            except ValueError:
                raise ValueError(f"row {number} is not a whole number: {row!r}") from None
        return total
