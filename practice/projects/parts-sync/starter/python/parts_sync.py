class PartsSync:
    def __init__(self, base_url: str) -> None:
        pass

    def import_all(self) -> int:
        raise NotImplementedError

    def parts(self) -> list[str]:
        raise NotImplementedError
