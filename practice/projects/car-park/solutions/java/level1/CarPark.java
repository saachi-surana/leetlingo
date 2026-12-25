import java.util.*;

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
    Space s = byPlate.remove(plate);
    if (s == null) return null;
    int minutes = time - s.stay.since;
    s.stay = null;
    return minutes;
  }

  String find(String plate) {
    Space s = byPlate.get(plate);
    return s == null ? null : s.id;
  }
}
