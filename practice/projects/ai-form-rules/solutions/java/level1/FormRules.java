import java.util.*;

/** Validates form answers against simple rules. */
class FormRules {
  private static class Rule {
    final String name;
    final String type;
    boolean required;
    Integer min;
    Integer max;

    Rule(String line) {
      int colon = line.indexOf(':');
      name = line.substring(0, colon).trim();
      String[] parts = line.substring(colon + 1).split(",");
      type = parts[0].trim();
      for (int i = 1; i < parts.length; i++) {
        String part = parts[i].trim();
        if (part.equals("required")) required = true;
        else if (part.startsWith("min ")) min = Integer.valueOf(part.substring(4).trim());
        else if (part.startsWith("max ")) max = Integer.valueOf(part.substring(4).trim());
      }
    }

    /** The first problem with a trimmed answer, or null. */
    String problem(String value) {
      if (value.isEmpty()) return required ? "is required" : null;
      boolean number = type.equals("number");
      if (number && !value.matches("-?\\d{1,9}")) return "must be a number";
      int size = number ? Integer.parseInt(value) : value.length();
      String verb = number ? "must be" : "must have";
      String unit = number ? "" : " characters";
      if (min != null && size < min) return verb + " at least " + min + unit;
      if (max != null && size > max) return verb + " at most " + max + unit;
      return null;
    }
  }

  List<String> check(List<String> rules, List<String> answers) {
    Map<String, String> values = values(answers);
    List<String> problems = new ArrayList<>();
    for (String line : rules) {
      Rule rule = new Rule(line);
      String problem = rule.problem(values.getOrDefault(rule.name, ""));
      if (problem != null) problems.add(rule.name + ": " + problem);
    }
    return problems;
  }

  private static Map<String, String> values(List<String> answers) {
    Map<String, String> values = new LinkedHashMap<>();
    for (String answer : answers) {
      String[] parts = answer.split("=", 2);
      values.put(parts[0].trim(), parts.length > 1 ? parts[1].trim() : "");
    }
    return values;
  }
}
