from collections import Counter


def longest_fresh(songs, limit):
    plays = Counter()
    best = left = 0
    for right, song in enumerate(songs):
        plays[song] += 1
        while plays[song] > limit:
            plays[songs[left]] -= 1
            left += 1
        best = max(best, right - left + 1)
    return best
