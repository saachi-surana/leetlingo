from itertools import cycle


def encode(text, key):
    shifts = cycle(ord(k) - ord("a") for k in key)
    out = []
    for ch in text:
        if ch.isascii() and ch.isalpha():
            base = ord("a") if ch.islower() else ord("A")
            out.append(chr(base + (ord(ch) - base + next(shifts)) % 26))
        else:
            out.append(ch)
    return "".join(out)
