def longest_balanced(days):
    first_seen = {0: 0}  # work minus rest -> earliest position
    balance = best = 0
    for i, day in enumerate(days, 1):
        balance += 1 if day == "W" else -1
        best = max(best, i - first_seen.setdefault(balance, i))
    return best
