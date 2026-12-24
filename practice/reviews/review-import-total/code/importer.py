class Importer:
    """Reads amounts from an uploaded file."""

    def total(self, rows):
        total = 0
        for row in rows:
            try:
                total += int(row)
            except ValueError:
                # Skip rows that cannot be parsed so one bad row never breaks the import.
                pass
        return total
