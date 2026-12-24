def change(price, paid):
    if paid < price:
        return []
    left = paid - price
    out = []
    for coin in (50, 20, 10, 5, 1):
        count, left = divmod(left, coin)
        out.append(count)
    return out
