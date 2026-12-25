import json
from urllib.error import HTTPError
from urllib.request import urlopen

class WeatherClient:
    def __init__(self, base_url: str) -> None:
        self.base = base_url

    def celsius(self, city: str) -> int | None:
        url = f"{self.base}/weather/{city}"
        try:
            with urlopen(url) as response:
                return json.load(response)["celsius"]
        except OSError:  # HTTPError is one too
            return None
