import java.util.*;

class ConfigStore {
  private final Map<String, String> values = new HashMap<>();

  String put(String key, String value) {
    return values.put(key, value);
  }

  String get(String key) {
    return values.get(key);
  }

  boolean remove(String key) {
    return values.remove(key) != null;
  }

  Integer increment(String key, int by) {
    String old = values.getOrDefault(key, "0");
    int next;
    try {
      next = Integer.parseInt(old) + by;
    } catch (NumberFormatException e) {
      return null;
    }
    values.put(key, String.valueOf(next));
    return next;
  }
}
