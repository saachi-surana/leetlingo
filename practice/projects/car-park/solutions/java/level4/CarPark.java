import java.util.*;
import java.util.stream.Collectors;

class CarPark {
  private static final List<String> SIZES = List.of("small", "medium", "large");

  private static class Space {
    final String id;
    final int size;
    Stay stay; // null when empty
    final List<Booking> bookings = new ArrayList<>();

    Space(String id, int size) {
      this.id = id;
      this.size = size;
    }

    Booking bookingAt(int time) {
      return bookings.stream().filter(b -> b.start <= time && time < b.end).findFirst().orElse(null);
    }

    boolean openTo(String plate, int time) {
      Booking b = bookingAt(time);
      return stay == null && (b == null || b.plate.equals(plate));
    }
  }

  private record Stay(String plate, int size, int since) {}

  private record Booking(String plate, int start, int end) {}

  private record Waiter(String plate, String size) {}

  /** Smallest first, then by id: the order in which spaces are offered. */
  private final TreeSet<Space> spaces = new TreeSet<>(Comparator.comparingInt((Space s) -> s.size).thenComparing(s -> s.id));
  private final Map<String, Space> byPlate = new HashMap<>();
  private final Map<String, Integer> rates = new HashMap<>();
  private final Map<String, Integer> paid = new HashMap<>();
  private final List<Waiter> waiters = new ArrayList<>();
  private final Map<String, List<String>> visits = new HashMap<>();

  boolean addSpace(String id, String size) {
    if (spaces.stream().anyMatch(s -> s.id.equals(id))) return false;
    return spaces.add(new Space(id, SIZES.indexOf(size)));
  }

  String park(int time, String plate, String size) {
    if (byPlate.containsKey(plate)) return null;
    int need = SIZES.indexOf(size);
    for (Space s : spaces) {
      Booking b = s.bookingAt(time);
      if (b != null && b.plate.equals(plate) && s.stay == null && s.size >= need) return enter(time, plate, need, s);
    }
    for (Space s : spaces) {
      if (s.size >= need && s.openTo(plate, time)) return enter(time, plate, need, s);
    }
    return null;
  }

  private String enter(int time, String plate, int size, Space s) {
    s.stay = new Stay(plate, size, time);
    byPlate.put(plate, s);
    stopWaiting(plate);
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
    visits.computeIfAbsent(plate, k -> new ArrayList<>()).add(s.id + ":" + minutes);
    admitWaiting(time);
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

  String book(int time, String plate, String size, int start, int end) {
    if (end <= start || start < time) return null;
    int need = SIZES.indexOf(size);
    for (Space s : spaces) {
      boolean clash = s.bookings.stream().anyMatch(b -> b.start < end && start < b.end);
      boolean occupied = s.stay != null && start <= time;
      if (s.size < need || clash || occupied) continue;
      s.bookings.add(new Booking(plate, start, end));
      return s.id;
    }
    return null;
  }

  boolean cancelBooking(String plate, int start) {
    for (Space s : spaces) if (s.bookings.removeIf(b -> b.plate.equals(plate) && b.start == start)) return true;
    return false;
  }

  int freeSpaces(int time) {
    return (int) spaces.stream().filter(s -> s.stay == null && s.bookingAt(time) == null).count();
  }

  String parkOrWait(int time, String plate, String size) {
    String space = park(time, plate, size);
    boolean known = byPlate.containsKey(plate) || waiting().contains(plate);
    if (space == null && !known) waiters.add(new Waiter(plate, size));
    return space;
  }

  List<String> waiting() {
    return waiters.stream().map(Waiter::plate).toList();
  }

  boolean stopWaiting(String plate) {
    return waiters.removeIf(w -> w.plate.equals(plate));
  }

  boolean moveTo(int time, String plate, String space) {
    Space from = byPlate.get(plate);
    Space to = spaces.stream().filter(s -> s.id.equals(space)).findFirst().orElse(null);
    if (from == null || to == null || to.size < from.stay.size || !to.openTo(plate, time)) return false;
    to.stay = from.stay;
    from.stay = null;
    byPlate.put(plate, to);
    admitWaiting(time);
    return true;
  }

  List<String> visits(String plate) {
    return visits.getOrDefault(plate, List.of());
  }

  /** Try everyone once, in order; park() takes the successful ones off the list. */
  private void admitWaiting(int time) {
    for (Waiter w : List.copyOf(waiters)) park(time, w.plate, w.size);
  }
}
