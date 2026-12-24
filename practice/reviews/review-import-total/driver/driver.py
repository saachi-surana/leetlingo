from importer import Importer


class Driver:
    def total(self, rows):
        try:
            return Importer().total(rows)
        except ValueError as e:
            return f"error: {e}"
