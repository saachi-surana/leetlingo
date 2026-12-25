def longest_streak(steps, goal):
    best = run = 0
    for s in steps:
        run = run + 1 if s >= goal else 0
        best = max(best, run)
    return best
