from decimal import Decimal


class Invoice:
    """Checks payments against invoices."""

    def is_paid_exactly(self, prices, payment):
        total = sum(Decimal(p) for p in prices)
        return total == Decimal(payment)
