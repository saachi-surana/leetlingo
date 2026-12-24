def painted_cells(rows, cols, strokes, color):
    # Remember only the latest stroke on each row and column.
    latest = [[(0, 0)] * rows, [(0, 0)] * cols]
    for time, (kind, index, paint) in enumerate(strokes, 1):
        latest[kind][index] = (time, paint)
    return sum(max(r, c, key=lambda s: s[0])[1] == color for r in latest[0] for c in latest[1])
