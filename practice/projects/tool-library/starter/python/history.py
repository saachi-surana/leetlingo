class History:
    """What happened to each tool, oldest first, as "day event member"."""

    def __init__(self) -> None:
        self._lines: dict[str, list[str]] = {}

    def add(self, tool: str, day: int, event: str, member: str) -> None:
        self._lines.setdefault(tool, []).append(f"{day} {event} {member}")

    def of(self, tool: str) -> list[str]:
        return list(self._lines.get(tool, []))
