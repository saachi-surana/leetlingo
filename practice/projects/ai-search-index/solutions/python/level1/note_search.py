import re

WORD = re.compile(r"[^\W_]+")

class NoteSearch:
    """In-memory full-text search over notes."""

    def __init__(self) -> None:
        self.notes: dict[str, list[str]] = {}  # id -> its words, in order

    def add(self, id: str, text: str) -> None:
        self.notes[id] = WORD.findall(text.lower())

    def remove(self, id: str) -> bool:
        return self.notes.pop(id, None) is not None

    def search(self, query: str) -> list[str]:
        wanted = set(WORD.findall(query.lower()))
        if not wanted:
            return []
        scores = {}
        for id, words in self.notes.items():
            counts = [words.count(w) for w in wanted]
            if all(counts):
                scores[id] = sum(counts)
        return sorted(scores, key=lambda id: (-scores[id], id))
