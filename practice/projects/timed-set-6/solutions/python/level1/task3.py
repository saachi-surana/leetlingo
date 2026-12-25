def lit_cells(grid):
    r, c, dr, dc = 0, 0, 0, 1
    lit = set()
    # Light paths can be followed backwards, so a beam from outside never loops.
    while 0 <= r < len(grid) and 0 <= c < len(grid[0]):
        lit.add((r, c))
        if grid[r][c] == "/":
            dr, dc = -dc, -dr
        elif grid[r][c] == "N":
            dr, dc = dc, dr
        r, c = r + dr, c + dc
    return len(lit)
