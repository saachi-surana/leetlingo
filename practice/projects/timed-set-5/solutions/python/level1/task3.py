def islands(heights, level):
    dry = {(r, c) for r, row in enumerate(heights) for c, h in enumerate(row) if h > level}
    count = 0
    while dry:
        count += 1
        stack = [dry.pop()]
        while stack:
            r, c = stack.pop()
            for cell in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if cell in dry:
                    dry.remove(cell)
                    stack.append(cell)
    return count
