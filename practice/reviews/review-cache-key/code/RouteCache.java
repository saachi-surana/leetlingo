import java.util.HashMap;
import java.util.Map;

/** Caches distances between stops. */
class RouteCache {
  private final Map<String, Integer> distances = new HashMap<>();

  void save(String from, String to, int distance) {
    distances.put(key(from, to), distance);
  }

  Integer load(String from, String to) {
    return distances.get(key(from, to));
  }

  private static String key(String from, String to) {
    return from + to;
  }
}
