class NoteSearch:
    """In-memory full-text search over notes."""

    def __init__(self) -> None:
        self.notes: dict[str, str] = {}

    def add(self, id: str, text: str) -> None:
        self.notes[id] = text.lower()

    def remove(self, id: str) -> bool:
        return self.notes.pop(id, None) is not None

    def search(self, query: str) -> list[str]:
        """Returns matching notes, best match first."""
        words = query.lower().split(" ")
        scores = {}
        for id, text in self.notes.items():
            score = sum(1 for word in words if word in text)
            if score > 0:
                scores[id] = score
        return sorted(scores, key=lambda id: scores[id], reverse=True)
