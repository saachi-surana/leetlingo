from dataclasses import dataclass
from datetime import date


@dataclass
class Parcel:
    """A parcel in a locker. The customer and the helpers may pick it up."""

    id: str
    customer: str
    size: str
    locker: int
    due: date
    helpers: list[str]

    def is_for(self, person: str) -> bool:
        return person == self.customer or person in self.helpers
