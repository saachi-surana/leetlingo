from itertools import accumulate


def best_two_shifts(pay, length):
    if len(pay) < 2 * length:
        return 0
    total = [0, *accumulate(pay)]
    shift = [total[i + length] - total[i] for i in range(len(pay) - length + 1)]
    # best_first[i]: the best shift starting at or before hour i
    best_first = list(accumulate(shift, max))
    return max(best_first[i - length] + shift[i] for i in range(length, len(shift)))
