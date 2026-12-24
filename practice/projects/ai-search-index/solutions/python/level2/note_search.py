import re
from collections import Counter

WORD = re.compile(r"[^\W_]+")
PART = re.compile(r'"([^"]*)"|([^\W_]+)(\*?)')

class NoteSearch:
    """In-memory full-text search over notes."""

    def __init__(self) -> None:
        self.notes: dict[str, list[str]] = {}  # id -> its words, in order

    def add(self, id: str, text: str) -> None:
        self.notes[id] = WORD.findall(text.lower())

    def remove(self, id: str) -> bool:
        return self.notes.pop(id, None) is not None

    def search(self, query: str) -> list[str]:
        wanted = self._parse(query)
        if not wanted:
            return []
        scores = {}
        for id, words in self.notes.items():
            counts = [self._count(words, part) for part in wanted]
            if all(counts):
                scores[id] = sum(counts)
        return sorted(scores, key=lambda id: (-scores[id], id))

    @staticmethod
    def _parse(query: str) -> set[tuple[str, ...]]:
        """Each part of a query as a tuple of words. A prefix is one word ending in *."""
        parts = set()
        for quoted, word, star in PART.findall(query.lower()):
            parts.add((word + star,) if word else tuple(WORD.findall(quoted)))
        return parts - {()}

    @staticmethod
    def _count(words: list[str], part: tuple[str, ...]) -> int:
        """How many places in the note match a part of the query."""
        if part[0].endswith("*"):
            return sum(w.startswith(part[0][:-1]) for w in words)
        size = len(part)
        return sum(tuple(words[i : i + size]) == part for i in range(len(words) - size + 1))

    def suggest(self, start: str, n: int) -> list[str]:
        counts = Counter(w for words in self.notes.values() for w in words if w.startswith(start.lower()))
        return sorted(counts, key=lambda w: (-counts[w], w))[:n]
