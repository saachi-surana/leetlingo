class Trend:
    """Smooths a series of values."""

    def moving_average(self, values, size):
        return [sum(values[i : i + size]) / size for i in range(len(values) - size + 1)]
