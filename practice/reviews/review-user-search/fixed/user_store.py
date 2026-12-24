import sqlite3


class UserStore:
    """Looks up users in the database."""

    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("CREATE TABLE users (id INTEGER, name TEXT)")
        self.db.executemany("INSERT INTO users VALUES (?, ?)", [(1, "Ana"), (2, "Bo"), (3, "Conor O'Neil")])

    def find_by_name(self, name):
        query = "SELECT id FROM users WHERE name = ?"
        return [row[0] for row in self.db.execute(query, (name,))]
