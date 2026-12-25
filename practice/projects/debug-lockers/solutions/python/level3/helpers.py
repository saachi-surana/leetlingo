class Helpers:
    """The people in each customer's profile who may pick up the parcels too."""

    def __init__(self) -> None:
        self._by_customer: dict[str, list[str]] = {}

    def add(self, customer: str, person: str) -> None:
        self._by_customer.setdefault(customer, []).append(person)

    def of(self, customer: str) -> list[str]:
        """A copy, since each parcel changes its own list."""
        return list(self._by_customer.get(customer, []))
