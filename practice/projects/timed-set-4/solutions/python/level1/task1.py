def fastest_lap(times):
    laps = [b - a for a, b in zip([0] + times, times)]
    return laps.index(min(laps)) + 1
