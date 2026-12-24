import re

class Rule:
    def __init__(self, line: str) -> None:
        name, _, rest = line.partition(":")
        kind, *parts = [part.strip() for part in rest.split(",")]
        self.name = name.strip()
        self.type, _, options = kind.partition(" ")
        self.choices = [c.strip() for c in options.split("|")]
        self.condition: tuple[str, str] | None = None
        self.required = "required" in parts
        self.min = self.max = None
        for part in parts:
            word, _, value = part.partition(" ")
            if word == "min":
                self.min = int(value)
            elif word == "max":
                self.max = int(value)
            elif word == "if":
                field, _, wanted = value.partition(" is ")
                self.condition = (field.strip(), wanted.strip().lower())

    def problem(self, value: str) -> str | None:
        """The first problem with a trimmed answer."""
        if not value:
            return "is required" if self.required else None
        if self.type == "choice":
            allowed = [c.lower() for c in self.choices]
            return None if value.lower() in allowed else f"must be one of {', '.join(self.choices)}"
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
        by_name = {rule.name: rule for rule in map(Rule, rules)}
        for rule in by_name.values():
            if not self._applies(rule, by_name, values):
                continue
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

    def _applies(self, rule: Rule, rules: dict[str, Rule], values: dict[str, str]) -> bool:
        """Whether a rule's condition is met, following conditions of other fields."""
        if rule.condition is None:
            return True
        field, wanted = rule.condition
        if field in rules and not self._applies(rules[field], rules, values):
            return False
        return values.get(field, "").lower() == wanted

    def unused(self, rules: list[str], answers: list[str]) -> list[str]:
        by_name = {rule.name: rule for rule in map(Rule, rules)}
        values = self._values(answers)
        return [n for n in values if n not in by_name or not self._applies(by_name[n], by_name, values)]
