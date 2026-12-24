from retry import Retry


class Driver:
    def run(self, failures):
        calls = 0

        def operation():
            nonlocal calls
            calls += 1
            if calls <= failures:
                raise RuntimeError(f"failure {calls}")
            return calls

        try:
            return Retry().run(operation)
        except RuntimeError as e:
            return f"error: {e}"
