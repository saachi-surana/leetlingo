def settle(grid):
    columns = []
    for column in zip(*grid):
        # Between ledges, blocks sink below the empty cells ('.' sorts after '#').
        parts = "".join(column).split("*")
        columns.append("*".join("".join(sorted(p, reverse=True)) for p in parts))
    return ["".join(row) for row in zip(*columns)]
