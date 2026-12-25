import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Thread-safe click counts. */
class ClickCounter {
  private final Map<String, Integer> counts = new ConcurrentHashMap<>();

  void record(String page) {
    counts.merge(page, 1, Integer::sum);
  }

  int count(String page) {
    return counts.getOrDefault(page, 0);
  }
}
