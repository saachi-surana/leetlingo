def lucky_tickets(first, last):
    sums = [n // 100 + n // 10 % 10 + n % 10 for n in range(1000)]
    return sum(sums[t // 1000] == sums[t % 1000] for t in range(first, last + 1))
