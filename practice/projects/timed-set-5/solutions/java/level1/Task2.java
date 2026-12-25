import java.util.List;
import java.util.regex.*;

class Task2 {
  String fill(String template, List<String> values) {
    return Pattern.compile("\\{(\\d{1,9})}").matcher(template).replaceAll(m -> {
      int n = Integer.parseInt(m.group(1));
      return Matcher.quoteReplacement(n < values.size() ? values.get(n) : m.group());
    });
  }
}
