import os


class Files:
    """Serves uploaded files."""

    root = "/srv/uploads"

    def locate(self, name):
        if not name:
            return None
        path = os.path.normpath(os.path.join(self.root, name))
        return path if path.startswith(self.root + os.sep) else None
