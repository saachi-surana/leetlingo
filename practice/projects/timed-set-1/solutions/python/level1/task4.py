from collections import Counter


def count_pairs(temps, gap):
    seen = Counter()
    pairs = 0
    for t in temps:
        pairs += seen[t - gap]
        if gap:
            pairs += seen[t + gap]
        seen[t] += 1
    return pairs
