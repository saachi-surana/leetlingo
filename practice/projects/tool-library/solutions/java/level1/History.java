import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** What happened to each tool, oldest first, as "day event member". */
class History {
  private final Map<String, List<String>> lines = new HashMap<>();

  void add(String tool, int day, String event, String member) {
    lines.computeIfAbsent(tool, t -> new ArrayList<>()).add(day + " " + event + " " + member);
  }

  List<String> of(String tool) {
    return List.copyOf(lines.getOrDefault(tool, List.of()));
  }
}
