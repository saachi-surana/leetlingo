class Retry:
    """Repeats an operation that sometimes fails."""

    attempts = 3

    def run(self, operation):
        last_error = None
        for _ in range(self.attempts):
            try:
                return operation()
            except Exception as error:
                last_error = error
        raise last_error
