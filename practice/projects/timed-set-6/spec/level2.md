Run a small program on an empty stack of whole numbers. The instructions are:

- `PUSH n`: put n on the stack
- `POP`: remove the top
- `DUP`: copy the top
- `SWAP`: exchange the top two
- `ADD`, `SUB`, `MUL`: replace the top two with one result. `SUB` takes the top away from the one below it.

Return the top of the stack at the end. Return null if the stack is empty at the end, or as soon as an instruction does not have enough values. Results fit in an int.

Example: `["PUSH 7", "PUSH 2", "SUB"]` gives 5.

```java
Integer run(List<String> program)
```

```python
def run(program: list[str]) -> int | None
```
