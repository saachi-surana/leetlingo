from dataclasses import dataclass


@dataclass
class Member:
    email: str
    name: str
    last_visit: int


class Directory:
    """The members of a sports club."""

    def __init__(self) -> None:
        # In the order in which they joined.
        self._members: list[Member] = []
        # Where each email is in the list, because the entrance gate searches all day.
        self._places: dict[str, int] = {}

    def join(self, email: str, name: str, year: int) -> bool:
        if email in self._places:
            return False
        self._places[email] = len(self._members)
        self._members.append(Member(email, name, year))
        return True

    def find(self, email: str) -> str | None:
        member = self._member_with(email)
        return member.name if member else None

    def rename(self, email: str, name: str) -> bool:
        member = self._member_with(email)
        if member is None:
            return False
        member.name = name
        return True

    def change_email(self, email: str, new_email: str) -> bool:
        member = self._member_with(email)
        if member is None or new_email in self._places:
            return False
        member.email = new_email
        self._places[new_email] = self._places.pop(email)
        return True

    def visit(self, email: str, year: int) -> bool:
        member = self._member_with(email)
        if member is None:
            return False
        member.last_visit = max(member.last_visit, year)
        return True

    def last_visit(self, email: str) -> int | None:
        member = self._member_with(email)
        return member.last_visit if member else None

    def leave(self, email: str) -> bool:
        if email not in self._places:
            return False
        del self._members[self._places[email]]
        self._update_places()  # everybody behind this member has moved up
        return True

    def remove_inactive(self, year: int) -> int:
        """The yearly cleanup."""
        removed = 0
        for member in self._members:
            if member.last_visit < year:
                self._members.remove(member)
                removed += 1
        self._update_places()
        return removed

    def pages(self, size: int) -> int:
        return len(self._members) // size

    def page(self, number: int, size: int) -> list[str]:
        """One page of the printed directory. The first page has number 1."""
        if not 1 <= number <= self.pages(size):
            return []
        names = sorted(member.name for member in self._members)
        start = (number - 1) * size
        return names[start : start + size]

    def _member_with(self, email: str) -> Member | None:
        place = self._places.get(email)
        return None if place is None else self._members[place]

    def _update_places(self) -> None:
        self._places = {member.email: i for i, member in enumerate(self._members)}
