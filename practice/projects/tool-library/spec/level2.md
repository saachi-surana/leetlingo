The library bought two more drills. The code never expected that. Find every place that assumes something about it, before you change the first one.

- `addCopies` adds more copies of a tool that the library already has. It returns `"ok"`, `"error:no_tool"`, or `"error:count"` if the count is less than 1 (after checking the tool).
- A tool can be out as many times as there are copies. `borrow` returns `"error:taken"` only when all of them are out.
- A member can have only one copy of the same tool at a time. Otherwise `borrow` returns `"error:has_it"`. Check this after `"error:taken"` and before `"error:limit"`.
- `available` lists a tool once if at least one copy is there.
- `giveBackFrom` gives back the copy that this member has, with the same rules and codes as `giveBack`. If this member does not have the tool, it returns `"error:not_out"`.
- `giveBack` does not say who brings the tool. It works as before while only one copy is out. If several are out, it returns `"error:which"` and changes nothing.
- `overdue` has one line for each loan. Loans that are equally late are ordered by tool, and then by member.
- Due days, renewals, late fees and the limit on loans apply to each loan separately. The history of a tool covers all its copies. `addCopies` does not appear in it.
- For a tool with one copy, every method gives the same answers as before.

```java
String addCopies(String tool, int count)
String giveBackFrom(String member, String tool, int day)
```

```python
def add_copies(self, tool: str, count: int) -> str
def give_back_from(self, member: str, tool: str, day: int) -> str
```
