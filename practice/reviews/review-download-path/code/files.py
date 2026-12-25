import os


class Files:
    """Serves uploaded files."""

    root = "/srv/uploads"

    def locate(self, name):
        if not name:
            return None
        return os.path.join(self.root, name)
