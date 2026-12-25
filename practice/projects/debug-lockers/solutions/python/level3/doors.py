from threading import Lock, Thread
from typing import Callable


class Doors:
    """Stands in for the real doors. The tests decide what happens while the next one opens."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._jam_next = False
        self._during_next: Callable[[], object] | None = None

    def jam_next(self) -> None:
        self._jam_next = True

    def during_next(self, action: Callable[[], object]) -> None:
        self._during_next = action

    def open(self, locker: int) -> bool:
        """Opens a door, and returns when it is open. False if it jams."""
        with self._lock:
            jams, action = self._jam_next, self._during_next
            self._jam_next, self._during_next = False, None
        if action:
            run_at_the_other_screen(action, locker)
        return not jams


def run_at_the_other_screen(action: Callable[[], object], locker: int) -> None:
    """In another thread. The limit is only there to report code that would wait forever."""
    screen = Thread(target=action, daemon=True)
    screen.start()
    screen.join(3)
    if screen.is_alive():
        raise RuntimeError(f"the other screen had to wait for the door of locker {locker}")
