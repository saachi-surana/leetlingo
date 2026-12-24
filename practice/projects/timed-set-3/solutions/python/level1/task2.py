def free_time(meetings):
    gaps = []
    free = "09:00"
    # The extra meeting closes the last gap. Zero-padded times sort as text.
    for meeting in sorted(meetings + ["17:00-17:00"]):
        start, end = meeting.split("-")
        if start > "17:00":
            break
        if start > free:
            gaps.append(f"{free}-{start}")
        free = max(free, end)
    return gaps
