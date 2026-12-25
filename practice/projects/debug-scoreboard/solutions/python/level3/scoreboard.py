class Scoreboard:
    """Scores for a quiz night."""

    def __init__(self) -> None:
        # In the order in which players joined.
        self._players: list[str] = []
        self._totals: dict[str, int] = {}
        self._history: list[tuple[str, int]] = []

    def add_score(self, player: str, points: int) -> int:
        if player not in self._totals:
            self._players.append(player)
        self._history.append((player, points))
        self._totals[player] = self._totals.get(player, 0) + points
        return self._totals[player]

    def rank(self, player: str) -> int | None:
        own = self._totals.get(player)
        if own is None:
            return None
        rank = 1
        for other in self._totals.values():
            if other > own:
                rank += 1
        return rank

    def top(self, k: int) -> list[str]:
        return sorted(self._players, key=lambda p: -self._totals[p])[:k]

    def undo(self) -> bool:
        if not self._history:
            return False
        player, points = self._history.pop()
        if all(p != player for p, _ in self._history):
            self._players.remove(player)
            del self._totals[player]
            return True
        self._totals[player] -= points
        return True
