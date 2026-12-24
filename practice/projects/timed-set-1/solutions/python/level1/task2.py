def shorten(text):
    return " ".join(w if len(w) < 4 else f"{w[0]}{len(w) - 2}{w[-1]}" for w in text.split(" "))
