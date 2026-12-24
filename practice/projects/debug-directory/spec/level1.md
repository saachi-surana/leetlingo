A sports club keeps a directory of its members. Each member has a different email address, a name, and the year of the last visit.

You take over working code with bugs in it. Each level is a report from a user. Reproduce it first, find the cause, and then make the smallest change that repairs it. Do not rewrite the class: in a real team, others depend on it.

> When I search for Cy's email, I get Dee! For Dee's email, the page crashes. Ana is still right. Yesterday we corrected the spelling of Cy's name, so I think that this broke something. Apart from that, nothing happened, only Bo has left the club.

**What should happen:** `find` returns the name of the member with this email, or null if there is none. All other methods must also reach the right member.

- `join` returns false if the email is already in use.
- `rename`, `visit`, `changeEmail` and `leave` return false if there is no member with this email. `changeEmail` also returns false if the new email is in use.
- `visit` records a visit in that year. An earlier year than the known one changes nothing.

```java
boolean join(String email, String name, int year)
String find(String email)
boolean rename(String email, String name)
boolean changeEmail(String email, String newEmail)
boolean visit(String email, int year)
Integer lastVisit(String email)
boolean leave(String email)
int removeInactive(int year)
int pages(int size)
List<String> page(int number, int size)
```

```python
def join(self, email: str, name: str, year: int) -> bool
def find(self, email: str) -> str | None
def rename(self, email: str, name: str) -> bool
def change_email(self, email: str, new_email: str) -> bool
def visit(self, email: str, year: int) -> bool
def last_visit(self, email: str) -> int | None
def leave(self, email: str) -> bool
def remove_inactive(self, year: int) -> int
def pages(self, size: int) -> int
def page(self, number: int, size: int) -> list[str]
```
