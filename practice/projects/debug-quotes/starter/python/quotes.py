from dataclasses import dataclass


@dataclass(frozen=True)
class Price:
    from_day: int
    cents: int


@dataclass(frozen=True)
class Discount:
    min_people: int
    percent: int


class Quotes:
    """Works out what customers of a rental shop pay. Days are numbered from the start of the year."""

    def __init__(self) -> None:
        # By product. In each list, the last price is the newest.
        self._prices: dict[str, list[Price]] = {}
        self._discounts: list[Discount] = []
        # Quotes that were asked for before.
        self._remembered: dict[str, int | None] = {}
        self._worked_out = 0

    def set_price(self, product: str, from_day: int, cents: int) -> None:
        prices = [price for price in self._prices.get(product, []) if price.from_day != from_day]
        prices.append(Price(from_day, cents))
        self._prices[product] = prices
        # The quotes of this day are no longer right.
        for key in list(self._remembered):
            if key.startswith(f"{product}{from_day}"):
                del self._remembered[key]

    def group_discount(self, min_people: int, percent: int) -> None:
        self._discounts.append(Discount(min_people, percent))

    def quote(self, product: str, day: int, people: int) -> int | None:
        key = f"{product}{day}{people}"
        if key not in self._remembered:
            self._remembered[key] = self._work_out(product, day, people)
        return self._remembered[key]

    def cheapest_day(self, product: str, first_day: int, last_day: int, people: int) -> int | None:
        """The first day with the lowest quote, or None if there is no price on any of these days."""
        best = None
        lowest = 0
        for day in range(first_day, last_day + 1):
            cents = self.quote(product, day, people)
            if cents is not None and (best is None or cents < lowest):
                best = day
                lowest = cents
        return best

    def worked_out(self) -> int:
        """How often a quote was not remembered."""
        return self._worked_out

    def prices(self, product: str) -> list[str]:
        prices = sorted(self._prices.get(product, []), key=lambda price: price.from_day)
        return [f"from {price.from_day}: {price.cents // 100}.{price.cents % 100:02d}" for price in prices]

    def _work_out(self, product: str, day: int, people: int) -> int | None:
        self._worked_out += 1
        price = self._price_on(self._prices.get(product, []), day)
        if price is None:
            return None
        total = price.cents * people
        return (total * (100 - self._percent_for(people)) + 50) // 100

    @staticmethod
    def _price_on(prices: list[Price], day: int) -> Price | None:
        """The price that is valid on this day. Halves the range, since some products have years of prices."""
        low, high = 0, len(prices)
        while low < high:
            middle = (low + high) // 2
            if prices[middle].from_day <= day:
                low = middle + 1
            else:
                high = middle
        return prices[low - 1] if low else None

    def _percent_for(self, people: int) -> int:
        return max((d.percent for d in self._discounts if people >= d.min_people), default=0)
