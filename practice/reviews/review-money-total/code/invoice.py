class Invoice:
    """Checks payments against invoices."""

    def is_paid_exactly(self, prices, payment):
        total = sum(float(p) for p in prices)
        return total == float(payment)
