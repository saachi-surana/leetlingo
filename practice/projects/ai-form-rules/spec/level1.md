A form builder checks answers against rules. A form is described by lines such as `age: number, required, min 18`, and answers arrive as lines such as `age=21`.

You start with a first draft written by an assistant. It compiles, reads well, and is wrong in several places. Use any assistant you like to repair and extend it. The tests are hidden, as in a real round: read the rules, find the cases yourself, and test before you trust.

- `check` takes the rules and the answers and returns a list of problems as `"field: problem"`, in the order of the rules, and an empty list if all is well.

A rule is a field name, a colon, and parts separated by commas. The first part is the type: `text` or `number` (a whole number, possibly negative). The others, in any order and each optional: `required`, `min N` and `max N`. For numbers they limit the value; for text, the length. Both limits are allowed values themselves.

- An answer that is missing, empty, or only spaces counts as not given. Then the only possible problem is `"is required"`.
- Otherwise remove spaces around the answer, and report the **first** problem of: `"must be a number"`, `"must be at least N"`, `"must be at most N"`. For text, the last two are `"must have at least N characters"` and `"must have at most N characters"`.
- Only the first `=` separates the name from the answer. If a field is answered twice, the last one counts. Answers for unknown fields are ignored.

```java
List<String> check(List<String> rules, List<String> answers)
```

```python
def check(self, rules: list[str], answers: list[str]) -> list[str]
```
