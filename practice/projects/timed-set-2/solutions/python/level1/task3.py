def ring_sums(grid):
    rows, cols = len(grid), len(grid[0])
    sums = [0] * ((min(rows, cols) + 1) // 2)
    for r, row in enumerate(grid):
        for c, value in enumerate(row):
            # A cell's ring is its distance to the nearest edge.
            sums[min(r, rows - 1 - r, c, cols - 1 - c)] += value
    return sums
