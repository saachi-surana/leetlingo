from dataclasses import dataclass, field, replace


@dataclass(frozen=True)
class Meal:
    """A dish as the kitchen has to prepare it."""

    dish: str
    wishes: tuple[str, ...]

    def label(self) -> str:
        return f"{self.dish} ({', '.join(self.wishes)})" if self.wishes else self.dish


@dataclass
class Line:
    meal: Meal
    unit_cents: int
    quantity: int

    def cents(self) -> int:
        return self.quantity * self.unit_cents


@dataclass
class Order:
    company: str
    lines: list[Line] = field(default_factory=list)
    percent_off: int = 0


class Catering:
    """Lunch orders of offices."""

    def __init__(self) -> None:
        self._orders: dict[str, Order] = {}

    def open(self, id: str, company: str) -> bool:
        if id in self._orders:
            return False
        self._orders[id] = Order(company)
        return True

    def add(self, id: str, quantity: int, dish: str, wishes: list[str], price: str) -> bool:
        order = self._orders.get(id)
        if order is None or quantity < 1:
            return False
        meal = Meal(dish, tuple(sorted(wishes)))
        unit_cents = self._to_cents(price)
        for line in order.lines:
            if line.meal == meal and line.unit_cents == unit_cents:
                line.quantity += quantity
                return True
        order.lines.append(Line(meal, unit_cents, quantity))
        return True

    def change_quantity(self, id: str, dish: str, quantity: int) -> bool:
        order = self._orders.get(id)
        if order is None:
            return False
        found = [line for line in order.lines if line.meal.dish == dish]
        if quantity == 0:
            order.lines = [line for line in order.lines if line.meal.dish != dish]
        else:
            for line in found:
                line.quantity = quantity
        return bool(found)

    def repeat(self, old_id: str, new_id: str) -> bool:
        old = self._orders.get(old_id)
        if old is None or new_id in self._orders:
            return False
        self._orders[new_id] = Order(old.company, [replace(line) for line in old.lines], old.percent_off)
        return True

    def discount(self, id: str, percent: int) -> bool:
        if id not in self._orders:
            return False
        self._orders[id].percent_off = percent
        return True

    def total(self, id: str) -> int | None:
        order = self._orders.get(id)
        if order is None:
            return None
        total = sum(line.cents() for line in order.lines)
        return (total * (100 - order.percent_off) + 50) // 100

    def invoice(self, id: str) -> list[str]:
        if id not in self._orders:
            return []
        return [f"{line.quantity} {line.meal.label()} {self._to_text(line.cents())}" for line in self._orders[id].lines]

    def kitchen_list(self) -> list[str]:
        """What to cook, over all orders."""
        quantities: dict[Meal, int] = {}
        for order in self._orders.values():
            for line in order.lines:
                quantities[line.meal] = quantities.get(line.meal, 0) + line.quantity
        return [f"{quantities[meal]} {meal.label()}" for meal in sorted(quantities, key=Meal.label)]

    @staticmethod
    def _to_cents(price: str) -> int:
        return round(float(price) * 100)

    @staticmethod
    def _to_text(cents: int) -> str:
        return f"{cents // 100}.{cents % 100:02d}"
