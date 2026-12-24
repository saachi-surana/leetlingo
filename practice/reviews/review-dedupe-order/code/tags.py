class Tags:
    """Cleans up user-entered tags."""

    def clean(self, tags):
        # Lowercase for case-insensitive comparison, and sort for a stable result.
        return sorted(set(t.lower() for t in tags))
