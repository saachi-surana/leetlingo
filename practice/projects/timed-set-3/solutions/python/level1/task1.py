def rising_codes(codes):
    return sum(all(a < b for a, b in zip(str(c), str(c)[1:])) for c in codes)
