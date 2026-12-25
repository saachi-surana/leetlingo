"""How long a parcel may stay, and what it costs after that."""

from datetime import date, datetime, timedelta

FREE_DAYS = 3
CENTS_PER_DAY = 150
MOST_CENTS = 900


def due_date(dropped_off: datetime) -> date:
    """The last day on which the pick-up is free."""
    return dropped_off.date() + timedelta(days=FREE_DAYS)


def days_late(due: date, now: datetime) -> int:
    """How many days have begun since the last free day."""
    return max(0, day_of_year(now) - day_of_year(due))


def day_of_year(day: date) -> int:
    return day.timetuple().tm_yday


def fee(due: date, now: datetime) -> int:
    return min(MOST_CENTS, days_late(due, now) * CENTS_PER_DAY)
