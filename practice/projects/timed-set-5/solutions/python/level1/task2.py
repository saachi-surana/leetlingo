import re


def fill(template, values):
    def value(match):
        n = int(match[1])
        return values[n] if n < len(values) else match[0]

    return re.sub(r"\{(\d+)\}", value, template)
