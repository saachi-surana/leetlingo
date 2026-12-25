def valleys(heights):
    count = 0
    descending = False  # the last change of height was downward
    for before, after in zip(heights, heights[1:]):
        if after > before and descending:
            count += 1
        if after != before:
            descending = after < before
    return count
