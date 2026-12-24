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
        scores = sorted(self._totals.values(), reverse=True)
        # Walk up from the player's own place to the first one with the same score.
        place = len(scores) - 1 - scores[::-1].index(own)
        while place > 0 and scores[place - 1] is own:
            place -= 1
        return place + 1

    def top(self, k: int) -> list[str]:
        self._players.sort(key=lambda p: -self._totals[p])
        return self._players[:k]

    def undo(self) -> bool:
        if not self._history:
            return False
        player, points = self._history.pop()
        self._totals[player] -= points
        return True
