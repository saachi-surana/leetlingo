import java.util.*;

/** Validates form answers against simple rules. */
class FormRules {
  List<String> check(List<String> rules, List<String> answers) {
    Map<String, String> values = new HashMap<>();
    for (String answer : answers) {
      String[] parts = answer.split("=");
      values.put(parts[0], parts.length > 1 ? parts[1] : "");
    }

    List<String> problems = new ArrayList<>();
    for (String rule : rules) {
      String[] nameAndParts = rule.split(": ");
      String name = nameAndParts[0];
      String[] parts = nameAndParts[1].split(", ");
      String value = values.getOrDefault(name, "");

      if (value.isEmpty() && rule.contains("required")) {
        problems.add(name + ": is required");
        continue;
      }
      if (parts[0].equals("number") && !value.matches("\\d+")) {
        problems.add(name + ": must be a number");
        continue;
      }
      int size = parts[0].equals("number") ? Integer.parseInt(value) : value.length();
      for (String part : parts) {
        if (part.startsWith("min ") && size <= Integer.parseInt(part.substring(4))) {
          problems.add(name + ": must be at least " + part.substring(4));
        }
        if (part.startsWith("max ") && size >= Integer.parseInt(part.substring(4))) {
          problems.add(name + ": must be at most " + part.substring(4));
        }
      }
    }
    return problems;
  }
}
