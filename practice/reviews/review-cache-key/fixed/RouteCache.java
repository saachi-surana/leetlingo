import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Caches distances between stops. */
class RouteCache {
  private final Map<List<String>, Integer> distances = new HashMap<>();

  void save(String from, String to, int distance) {
    distances.put(key(from, to), distance);
  }

  Integer load(String from, String to) {
    return distances.get(key(from, to));
  }

  private static List<String> key(String from, String to) {
    return List.of(from, to);
  }
}
