A weather service often fails for a moment. Your class gets its base address in the constructor. The test server watches how you call it: too many requests, or requests sent too soon, fail the test.

`GET /weather/{city}` returns `{ "city": "oslo", "celsius": 3 }`.

- `celsius` returns the temperature as a whole number.
- It returns null if the service does not know the city (404) or refuses the request (400).
- Make exactly one request per call for now, even when it fails. For any other failure, return null too.

```java
Integer celsius(String city)
```

```python
def celsius(self, city: str) -> int | None
```
