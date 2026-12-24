from collections import Counter


def even_pairs(words):
    seen = Counter()
    pairs = 0
    for word in words:
        odd = frozenset(ch for ch, n in Counter(word).items() if n % 2)
        pairs += seen[odd]
        seen[odd] += 1
    return pairs
