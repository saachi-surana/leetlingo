import java.util.*;

class RateLimiter {
  private static class Client {
    final int limit;
    final int window;
    int used;
    int current; // number of the window that "used" belongs to
    final TreeMap<Integer, Integer> allowed = new TreeMap<>(); // window start -> requests

    Client(int limit, int window) {
      this.limit = limit;
      this.window = window;
    }

    int remaining(int time) {
      if (time / window != current) {
        current = time / window;
        used = 0;
      }
      return limit - used;
    }
  }

  private final Map<String, Client> clients = new HashMap<>();
  private final Map<String, Integer> refusals = new HashMap<>();

  void configure(String client, int limit, int window) {
    clients.put(client, new Client(limit, window));
  }

  boolean allow(int time, String client) {
    Client c = clients.get(client);
    if (c == null || c.remaining(time) <= 0) {
      refusals.merge(client, 1, Integer::sum);
      return false;
    }
    c.used++;
    c.allowed.merge(time / c.window * c.window, 1, Integer::sum);
    return true;
  }

  Integer remaining(int time, String client) {
    Client c = clients.get(client);
    return c == null ? null : c.remaining(time);
  }

  int refused(String client) {
    return refusals.getOrDefault(client, 0);
  }

  List<String> noisiest(int n) {
    return refusals.entrySet().stream()
        .sorted(Map.Entry.<String, Integer>comparingByValue(Comparator.reverseOrder()).thenComparing(Map.Entry.comparingByKey()))
        .limit(n)
        .map(e -> e.getKey() + ":" + e.getValue())
        .toList();
  }

  Integer busiestWindow(String client) {
    Client c = clients.get(client);
    if (c == null) return null;
    TreeMap<Integer, Integer> totals = c.allowed;
    Integer best = null;
    for (int start : totals.keySet()) if (best == null || totals.get(start) > totals.get(best)) best = start;
    return best;
  }
}
