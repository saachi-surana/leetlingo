import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Meeting room bookings. Times are minutes since midnight. */
class Bookings {
  record Booking(int start, int end, String who) {}

  private final Map<String, List<Booking>> byRoom = new HashMap<>();
  /** Kept up to date, because the statistics page asks for it often. */
  private final Map<String, Integer> minutes = new HashMap<>();

  boolean book(String room, int start, int end, String who) {
    if (start >= end) return false;
    List<Booking> list = byRoom.computeIfAbsent(room, r -> new ArrayList<>());
    for (Booking b : list) {
      if (overlaps(b, start, end)) return false;
    }
    list.add(new Booking(start, end, who));
    minutes.merge(who, end - start, Integer::sum);
    return true;
  }

  private static boolean overlaps(Booking b, int start, int end) {
    return start < b.end() && b.start() < end;
  }

  boolean cancel(String room, int start) {
    List<Booking> list = byRoom.getOrDefault(room, List.of());
    for (int i = 0; i < list.size(); i++) {
      if (list.get(i).start() == start) {
        Booking gone = list.remove(i);
        minutes.merge(gone.who(), gone.start() - gone.end(), Integer::sum);
        return true;
      }
    }
    return false;
  }

  int minutesOf(String who) {
    return minutes.getOrDefault(who, 0);
  }

  List<String> schedule(String room) {
    return byRoom.getOrDefault(room, List.of()).stream()
        .sorted(Comparator.comparingInt(Booking::start))
        .map(b -> clock(b.start()) + "-" + clock(b.end()) + " " + b.who())
        .toList();
  }

  private static String clock(int minute) {
    return String.format("%d:%02d", minute / 60, minute % 60);
  }
}
