The API allows only a few requests at a time, and it has bad moments.

- On **429**, the `Retry-After` header says how many whole **seconds** to wait. Wait at least that long, and ask for the same page again.
- On a 5xx answer, wait at least 50 milliseconds, and ask for the same page again.
- Send at most **4** requests for one page, whatever the reasons for repeating were. If the fourth fails too, `tickets` returns null.
- On any other status that is not 200, return null at once.
- Never start again from the first page.

The waits in the tests are at most one second each.
