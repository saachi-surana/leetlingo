from itertools import groupby


def collapse(lines):
    out = []
    for line, run in groupby(lines):
        n = len(list(run))
        out.append(line if n == 1 else f"{line} (x{n})")
    return out
