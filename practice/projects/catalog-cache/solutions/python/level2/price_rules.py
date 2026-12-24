"""Turns catalog items into what a shopper pays. Do not change it."""


def cents(item: dict) -> int:
    """The item's price in cents. "sale" wins over "price" when present.

    An item with neither is not for sale, and gives -1.
    """
    for field in ("sale", "price"):
        if isinstance(item.get(field), int):
            return item[field]
    return -1
