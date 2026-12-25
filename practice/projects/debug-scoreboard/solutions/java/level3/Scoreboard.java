import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Scores for a quiz night. */
class Scoreboard {
  record Entry(String player, int points) {}

  /** In the order in which players joined. */
  private final List<String> players = new ArrayList<>();
  private final Map<String, Integer> totals = new HashMap<>();
  private final Deque<Entry> history = new ArrayDeque<>();

  int addScore(String player, int points) {
    if (!totals.containsKey(player)) players.add(player);
    history.push(new Entry(player, points));
    return totals.merge(player, points, Integer::sum);
  }

  Integer rank(String player) {
    Integer own = totals.get(player);
    if (own == null) return null;
    int rank = 1;
    for (Integer other : totals.values()) {
      if (other > own) rank++;
    }
    return rank;
  }

  List<String> top(int k) {
    List<String> sorted = new ArrayList<>(players);
    sorted.sort(Comparator.comparing(totals::get, Comparator.reverseOrder()));
    return sorted.subList(0, Math.min(k, sorted.size()));
  }

  boolean undo() {
    if (history.isEmpty()) return false;
    Entry last = history.pop();
    if (history.stream().noneMatch(e -> e.player().equals(last.player()))) {
      players.remove(last.player());
      totals.remove(last.player());
      return true;
    }
    totals.merge(last.player(), -last.points(), Integer::sum);
    return true;
  }
}
