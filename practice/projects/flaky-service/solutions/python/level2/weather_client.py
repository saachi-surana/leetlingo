import json
import time
from urllib.error import HTTPError
from urllib.request import urlopen

MAX_REQUESTS = 4
FIRST_DELAY_MS = 50
MAY_RECOVER = {429, 500, 502, 503, 504}

class WeatherClient:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def celsius(self, city: str) -> int | None:
        url = f"{self.base}/weather/{city}"
        for attempt in range(MAX_REQUESTS):
            wait = FIRST_DELAY_MS * 2**attempt
            try:
                with urlopen(url) as response:
                    return json.load(response)["celsius"]
            except HTTPError as e:
                if e.code not in MAY_RECOVER:
                    return None
            except OSError:
                pass  # the connection broke, which may also recover
            if attempt + 1 < MAX_REQUESTS:
                time.sleep(wait / 1000)
        return None
