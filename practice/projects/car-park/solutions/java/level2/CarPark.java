import java.util.*;
import java.util.stream.Collectors;

class CarPark {
  private static final List<String> SIZES = List.of("small", "medium", "large");

  private static class Space {
    final String id;
    final int size;
    Stay stay; // null when empty

    Space(String id, int size) {
      this.id = id;
      this.size = size;
    }
  }

  private record Stay(String plate, int size, int since) {}

  /** Smallest first, then by id: the order in which spaces are offered. */
  private final TreeSet<Space> spaces = new TreeSet<>(Comparator.comparingInt((Space s) -> s.size).thenComparing(s -> s.id));
  private final Map<String, Space> byPlate = new HashMap<>();
  private final Map<String, Integer> rates = new HashMap<>();
  private final Map<String, Integer> paid = new HashMap<>();

  boolean addSpace(String id, String size) {
    if (spaces.stream().anyMatch(s -> s.id.equals(id))) return false;
    return spaces.add(new Space(id, SIZES.indexOf(size)));
  }

  String park(int time, String plate, String size) {
    if (byPlate.containsKey(plate)) return null;
    int need = SIZES.indexOf(size);
    for (Space s : spaces) {
      if (s.stay == null && s.size >= need) return enter(time, plate, need, s);
    }
    return null;
  }

  private String enter(int time, String plate, int size, Space s) {
    s.stay = new Stay(plate, size, time);
    byPlate.put(plate, s);
    return s.id;
  }

  Integer leave(int time, String plate) {
    Space s = byPlate.get(plate);
    if (s == null) return null;
    int minutes = time - s.stay.since;
    checkout(time, plate);
    return minutes;
  }

  String find(String plate) {
    Space s = byPlate.get(plate);
    return s == null ? null : s.id;
  }

  void setRate(String size, int cents) {
    rates.put(size, cents);
  }

  Integer checkout(int time, String plate) {
    Space s = byPlate.remove(plate);
    if (s == null) return null;
    int minutes = time - s.stay.since;
    int fee = (minutes + 59) / 60 * rates.getOrDefault(SIZES.get(s.size), 0);
    paid.merge(plate, fee, Integer::sum);
    s.stay = null;
    return fee;
  }

  int revenue() {
    return paid.values().stream().mapToInt(Integer::intValue).sum();
  }

  List<String> topPayers(int n) {
    return paid.entrySet().stream()
        .filter(e -> e.getValue() > 0)
        .sorted(Map.Entry.<String, Integer>comparingByValue(Comparator.reverseOrder()).thenComparing(Map.Entry.comparingByKey()))
        .limit(n)
        .map(e -> e.getKey() + ":" + e.getValue())
        .collect(Collectors.toList());
  }
}
