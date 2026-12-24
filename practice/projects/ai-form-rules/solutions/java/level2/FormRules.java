import java.util.*;

/** Validates form answers against simple rules. */
class FormRules {
  private static class Rule {
    final String name;
    final String type;
    boolean required;
    Integer min;
    Integer max;
    List<String> choices = List.of();
    String conditionField;
    String conditionValue;

    Rule(String line) {
      int colon = line.indexOf(':');
      name = line.substring(0, colon).trim();
      String[] parts = line.substring(colon + 1).split(",");
      String[] kind = parts[0].trim().split(" ", 2);
      type = kind[0];
      if (type.equals("choice")) choices = Arrays.stream(kind[1].split("\\|")).map(String::trim).toList();
      for (int i = 1; i < parts.length; i++) {
        String part = parts[i].trim();
        if (part.equals("required")) required = true;
        else if (part.startsWith("min ")) min = Integer.valueOf(part.substring(4).trim());
        else if (part.startsWith("max ")) max = Integer.valueOf(part.substring(4).trim());
        else if (part.startsWith("if ")) {
          int is = part.indexOf(" is ");
          conditionField = part.substring(3, is).trim();
          conditionValue = part.substring(is + 4).trim();
        }
      }
    }

    /** The first problem with a trimmed answer, or null. */
    String problem(String value) {
      if (value.isEmpty()) return required ? "is required" : null;
      if (type.equals("choice")) {
        return choices.stream().anyMatch(value::equalsIgnoreCase) ? null : "must be one of " + String.join(", ", choices);
      }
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
    Map<String, Rule> byName = byName(rules);
    for (Rule rule : byName.values()) {
      if (!applies(rule, byName, values)) continue;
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

  private static Map<String, Rule> byName(List<String> rules) {
    Map<String, Rule> out = new LinkedHashMap<>();
    for (String line : rules) {
      Rule rule = new Rule(line);
      out.put(rule.name, rule);
    }
    return out;
  }

  /** Whether a rule's condition is met, following conditions of other fields. */
  private static boolean applies(Rule rule, Map<String, Rule> rules, Map<String, String> values) {
    if (rule.conditionField == null) return true;
    Rule other = rules.get(rule.conditionField);
    if (other != null && !applies(other, rules, values)) return false;
    return values.getOrDefault(rule.conditionField, "").equalsIgnoreCase(rule.conditionValue);
  }

  List<String> unused(List<String> rules, List<String> answers) {
    Map<String, Rule> byName = byName(rules);
    Map<String, String> values = values(answers);
    return values.keySet().stream().filter(name -> !byName.containsKey(name) || !applies(byName.get(name), byName, values)).toList();
  }
}
