from sales import Sales


class Driver:
    def by_region(self, lines):
        try:
            return Sales().by_region(lines)
        except ValueError as e:
            return f"error: {e}"
