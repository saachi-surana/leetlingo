import json
import time
from urllib.error import HTTPError
from urllib.request import urlopen

MAX_REQUESTS = 4
FIRST_DELAY_MS = 50
MAY_RECOVER = {429, 500, 502, 503, 504}
LONGEST_WAIT_MS = 1000

class WeatherClient:
    def __init__(self, base_url: str) -> None:
        self.base = base_url
        self.last_good: dict[str, int] = {}
        self.sent = 0

    def celsius(self, city: str) -> int | None:
        url = f"{self.base}/weather/{city}"
        for attempt in range(MAX_REQUESTS):
            wait = FIRST_DELAY_MS * 2**attempt
            try:
                self.sent += 1
                with urlopen(url) as response:
                    self.last_good[city] = json.load(response)["celsius"]
                    return self.last_good[city]
            except HTTPError as e:
                if e.code not in MAY_RECOVER:
                    return None
                wait = int(e.headers.get("Retry-After-Ms", wait))
            except OSError:
                pass  # the connection broke, which may also recover
            if wait > LONGEST_WAIT_MS:
                break
            if attempt + 1 < MAX_REQUESTS:
                time.sleep(wait / 1000)
        return self.last_good.get(city)

    def requests(self) -> int:
        return self.sent
