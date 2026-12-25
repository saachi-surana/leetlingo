You join the team behind a library that lends out tools. The code works and is in use, but nobody has written down how it works. Read all of it first: about ten minutes is normal. Start with `ToolLibrary`, and follow one `borrow` and one `giveBack` through the other classes.

Days are whole numbers. The member service is a separate system on the base address from the constructor, and the test server watches how you use it.

Add **renewals**. A member who has a tool can keep it for longer:

- The new due day is the old due day plus the number of days this member gets for a new loan. It does not depend on the day of renewing.
- A loan can be renewed twice.
- `renew` returns the same kind of codes as the other methods. When several reasons apply, the first in this list wins:
  1. `"error:no_tool"`: the library has no such tool.
  2. The member may not borrow. The rules and codes are those of `borrow`.
  3. `"error:not_out"`: this member does not have the tool now.
  4. `"error:overdue"`: the due day is over. On the due day itself, renewing is still possible.
  5. `"error:limit"`: the loan was already renewed twice.
- A renewal appears in the history of the tool as `renew`, in the same form as the other lines. Like everywhere, the history shows only what succeeded.
- Do as the existing code does: the member service is slow, and there is an agreement about how often to call it.

All existing methods must work as before. The tests check that too.

```java
String renew(String member, String tool, int day)
```

```python
def renew(self, member: str, tool: str, day: int) -> str
```
