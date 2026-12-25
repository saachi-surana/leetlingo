Add two things to the rules. Everything from level 1 still works.

- The type `choice` is followed by the allowed values, separated by `|`: `size: choice S|M|L, required`. Compare without regard to upper and lower case. The problem is `"must be one of S, M, L"`, as written in the rule.
- The part `if F is V` makes a rule apply only if the answer to field F equals V, ignoring case and spaces around it: `company: text, required, if work is yes`. If the condition is not met, the field is not checked at all. F may come before or after the field. If F has a condition of its own that is not met, F counts as not given.

- `unused` returns, in order and without repeats, the names of answered fields that no rule mentions, or whose condition is not met. An empty answer still counts as answered.

```java
List<String> unused(List<String> rules, List<String> answers)
```

```python
def unused(self, rules: list[str], answers: list[str]) -> list[str]
```
