def run(program):
    stack = []
    for line in program:
        op, *rest = line.split()
        if len(stack) < {"PUSH": 0, "POP": 1, "DUP": 1}.get(op, 2):
            return None
        if op == "PUSH":
            stack.append(int(rest[0]))
        elif op == "POP":
            stack.pop()
        elif op == "DUP":
            stack.append(stack[-1])
        else:
            top, below = stack.pop(), stack.pop()
            stack += {"SWAP": [top, below], "ADD": [below + top], "SUB": [below - top], "MUL": [below * top]}[op]
    return stack[-1] if stack else None
