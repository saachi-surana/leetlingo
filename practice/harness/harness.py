"""Python side of the runner's protocol. See Harness.java for the format."""

import importlib
import json
import os
import re
import sys
import traceback

out = os.fdopen(os.dup(1), "w", encoding="utf-8", buffering=1)
sys.stdout = sys.stderr  # the learner's own printing must not mix with replies
sys.stdin.reconfigure(encoding="utf-8")
sys.path.insert(0, os.getcwd())
sys.setrecursionlimit(5000)


def snake(name):
    return re.sub(r"(?<=[a-z0-9])([A-Z])", r"_\1", name).lower()


def read(parts):
    p = next(parts)
    if p == "n":
        return None
    kind, v = p[0], p[2:]
    if kind == "b":
        return v == "true"
    if kind == "i":
        return int(v)
    if kind == "d":
        return float(v)
    if kind == "s":
        return v.replace("\\t", "\t").replace("\\n", "\n").replace("\\\\", "\\")
    return [read(parts) for _ in range(int(v))]


def describe(e):
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename != __file__]
    where = f" at {os.path.basename(frames[-1].filename)}:{frames[-1].lineno}" if frames else ""
    return re.sub(r"[\t\r\n]+", " ", f"{type(e).__name__}: {e}{where}")


print("R", file=out)  # ready: the runner starts timing calls from here
target = None
for line in sys.stdin:
    op, name, count, *rest = line.rstrip("\n").split("\t")
    parts = iter(rest)
    args = [read(parts) for _ in range(int(count))]
    try:
        if op == "NEW":
            module = importlib.import_module(snake(name))
            # A file of plain functions works too; then the module is the target.
            target = getattr(module, name)(*args) if hasattr(module, name) else module
            print("V\tnull", file=out)
        else:
            method = getattr(target, snake(name), None)
            if method is None:
                print(f"M\t{snake(name)} with {count} parameter(s)", file=out)
                continue
            value = method(*args)
            print("V\t" + json.dumps(value, default=lambda o: list(o) if isinstance(o, (set, tuple)) else str(o)), file=out)
    except Exception as e:  # report it and keep serving the next case
        print("E\t" + describe(e), file=out)
