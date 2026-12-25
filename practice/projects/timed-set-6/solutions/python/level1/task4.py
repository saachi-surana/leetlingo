def team_sizes(people, events):
    parent = list(range(people))
    size = [1] * people

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    answers = []
    for kind, first, *rest in events:
        a = find(first)
        if kind == 2:
            answers.append(size[a])
            continue
        b = find(rest[0])
        if a != b:
            if size[a] < size[b]:
                a, b = b, a
            parent[b] = a  # the smaller tree goes under the larger
            size[a] += size[b]
    return answers
