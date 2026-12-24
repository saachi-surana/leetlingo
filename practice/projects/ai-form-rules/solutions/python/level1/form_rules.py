import re

class Rule:
    def __init__(self, line: str) -> None:
        name, _, rest = line.partition(":")
        kind, *parts = [part.strip() for part in rest.split(",")]
        self.name = name.strip()
        self.type = kind
        self.required = "required" in parts
        self.min = self.max = None
        for part in parts:
            word, _, value = part.partition(" ")
            if word == "min":
                self.min = int(value)
            elif word == "max":
                self.max = int(value)

    def problem(self, value: str) -> str | None:
        """The first problem with a trimmed answer."""
        if not value:
            return "is required" if self.required else None
        number = self.type == "number"
        if number and not re.fullmatch(r"-?[0-9]+", value):
            return "must be a number"
        size = int(value) if number else len(value)
        verb, unit = ("must be", "") if number else ("must have", " characters")
        if self.min is not None and size < self.min:
            return f"{verb} at least {self.min}{unit}"
        if self.max is not None and size > self.max:
            return f"{verb} at most {self.max}{unit}"
        return None

class FormRules:
    """Validates form answers against simple rules."""

    def check(self, rules: list[str], answers: list[str]) -> list[str]:
        values = self._values(answers)
        problems = []
        for rule in map(Rule, rules):
            problem = rule.problem(values.get(rule.name, ""))
            if problem:
                problems.append(f"{rule.name}: {problem}")
        return problems

    @staticmethod
    def _values(answers: list[str]) -> dict[str, str]:
        values = {}
        for answer in answers:
            name, _, value = answer.partition("=")
            values[name.strip()] = value.strip()
        return values
