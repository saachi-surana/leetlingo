def cleaned(grid, moves):
    r, c, dr, dc = 0, 0, 0, 1
    seen = {(0, 0)}
    for m in moves:
        if m == "R":
            dr, dc = dc, -dr
        elif m == "L":
            dr, dc = -dc, dr
        elif 0 <= r + dr < len(grid) and 0 <= c + dc < len(grid[0]) and grid[r + dr][c + dc] != "#":
            r, c = r + dr, c + dc
            seen.add((r, c))
    return len(seen)
