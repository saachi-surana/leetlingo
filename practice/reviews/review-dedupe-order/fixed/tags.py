class Tags:
    """Cleans up user-entered tags."""

    def clean(self, tags):
        first = {}
        for tag in tags:
            first.setdefault(tag.lower(), tag)
        return list(first.values())
