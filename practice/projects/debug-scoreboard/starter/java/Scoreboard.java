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
    List<Integer> scores = new ArrayList<>(totals.values());
    scores.sort(Comparator.reverseOrder());
    // Walk up from the player's own place to the first one with the same score.
    int place = scores.lastIndexOf(own);
    while (place > 0 && scores.get(place - 1) == own) place--;
    return place + 1;
  }

  List<String> top(int k) {
    players.sort(Comparator.comparing(totals::get, Comparator.reverseOrder()));
    return new ArrayList<>(players.subList(0, Math.min(k, players.size())));
  }

  boolean undo() {
    if (history.isEmpty()) return false;
    Entry last = history.pop();
    totals.merge(last.player(), -last.points(), Integer::sum);
    return true;
  }
}
