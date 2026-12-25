Now copy the tickets to an archive on the same address. The copy can stop at any moment, and another process will continue it. So the archive stores your position together with the data.

- `GET /archive/checkpoint` returns `{ "cursor": "s/3+=" }`, the position of the last saved batch. It is null when the archive is empty.
- `POST /archive/batches` saves some tickets and the new position in one step, or nothing at all. It answers 201:

```json
{ "after": null, "cursor": "s/3+=", "tickets": [{ "id": 7, "status": "open", "version": 3 }] }
```

`after` must be the position that the archive has now. If it is not, the archive answers **409** and saves nothing.

`sync` reads the checkpoint, and then the pages after that cursor until `more` is false. It saves each page as one batch, with the tickets as they came and the cursor of that page, before it reads the next one. It returns how many tickets it saved.

- The archive keeps every version, so save a ticket again if it appears again. The test server fails you if a version is saved twice or left out.
- Do not send a batch for an empty page. The position of the archive then stays as it is.
- All requests follow the rules of level 2 for waiting and repeating. If one fails for good, stop there and return what was saved so far.
- After a 5xx answer to a batch, you cannot know if it was saved. If you repeat it and get a 409, read the checkpoint. If it is the cursor of your batch, the batch was saved: count it and go on. If not, another process is at work: stop, and return what you saved.

```java
int sync()
```

```python
def sync(self) -> int
```
