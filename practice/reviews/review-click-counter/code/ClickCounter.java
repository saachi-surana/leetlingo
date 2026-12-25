import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Thread-safe click counts. */
class ClickCounter {
  private final Map<String, Integer> counts = new ConcurrentHashMap<>();

  void record(String page) {
    counts.put(page, counts.getOrDefault(page, 0) + 1);
  }

  int count(String page) {
    return counts.getOrDefault(page, 0);
  }
}
