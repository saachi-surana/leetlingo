Parcelo, a delivery company, calls your endpoint whenever something happens to a parcel. Anyone can call a public address, so every delivery is signed. You write the class behind the endpoint. Its constructor gets the base address of Parcelo's API, which you need in level 3, and the secret you share with Parcelo.

`receive` gets the signature header, the raw body and the current time in seconds. It returns the HTTP status to answer with.

```
t=1760000000,v1=5f8a...
{"id":"e1","type":"status","parcel":"P1","seq":1,"status":"picked_up"}
```

- `t` is the time of signing in seconds. `v1` is the HMAC-SHA256, in lower-case hex, of the text `t`, a dot, and the body, with the secret as key. Both the secret and the text are UTF-8.
- Compute it over the body exactly as you received it. Parsing the JSON and writing it again changes the bytes.
- While Parcelo changes its secret, the header has several `v1` fields. One correct one is enough. The fields can come in any order, and you ignore fields with other names.
- Answer **401** if there is no correct signature. This includes a header that is null, has no `t` or no `v1`, or makes no sense.
- Compare signatures in constant time, with a library function. The tests cannot measure this, but an interviewer will look for it.
- Answer **400** if the signature is correct but the body is not JSON.
- Otherwise answer **200**. An event of type `status` sets the status of its parcel. Ignore other types, but still answer 200. Ignore `id` and `seq` for now.
- `status` returns the current status of a parcel, or null if you have none.

In Java, use `javax.crypto.Mac` and `Json.java`. In Python, use `hmac` and `json`.

```java
int receive(String signature, String body, long now)
String status(String parcel)
```

```python
def receive(self, signature: str | None, body: str, now: int) -> int
def status(self, parcel: str) -> str | None
```
