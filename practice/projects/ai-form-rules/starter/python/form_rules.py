class FormRules:
    """Validates form answers against simple rules."""

    def check(self, rules: list[str], answers: list[str]) -> list[str]:
        values = {}
        for answer in answers:
            parts = answer.split("=")
            values[parts[0]] = parts[1]

        problems = []
        for rule in rules:
            name, rest = rule.split(": ")
            kind, *parts = rest.split(", ")
            value = values.get(name, "")

            if not value and "required" in rule:
                problems.append(f"{name}: is required")
                continue
            if kind == "number" and not value.isdigit():
                problems.append(f"{name}: must be a number")
                continue
            size = int(value) if kind == "number" else len(value)
            for part in parts:
                if part.startswith("min ") and size <= int(part[4:]):
                    problems.append(f"{name}: must be at least {part[4:]}")
                if part.startswith("max ") and size >= int(part[4:]):
                    problems.append(f"{name}: must be at most {part[4:]}")
        return problems
