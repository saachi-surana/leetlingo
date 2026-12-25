import java.util.*;

class RateLimiter {

  /** One allowed request. */
  private static class Use {
    final int time;
    final int cost;

    Use(int time, int cost) {
      this.time = time;
      this.cost = cost;
    }
  }

  /** A limit in units per window, fixed or sliding. */
  private static class Limit {
    final int limit;
    final int window;
    final boolean sliding;
    final List<Use> uses = new ArrayList<>(); // oldest first

    Limit(int limit, int window, boolean sliding) {
      this.limit = limit;
      this.window = window;
      this.sliding = sliding;
    }

    /** The time at which a use stops counting. */
    int leaves(Use u) {
      return sliding ? u.time + window : (u.time / window + 1) * window;
    }

    int remaining(int time) {
      return limit - uses.stream().filter(u -> leaves(u) > time).mapToInt(u -> u.cost).sum();
    }

    /** The first time from "time" on at which "cost" fits. Needs cost <= limit. */
    int opensAt(int time, int cost) {
      int free = remaining(time);
      for (Use u : uses) {
        if (free >= cost) break;
        if (leaves(u) <= time) continue;
        free += u.cost;
        if (free >= cost) return leaves(u);
      }
      return time;
    }
  }

  private static class Client {
    final Limit own;

    Client(Limit own) {
      this.own = own;
    }
  }

  private final Map<String, Client> clients = new HashMap<>();
  private final Map<String, Integer> refusals = new HashMap<>();

  void configure(String client, int limit, int window) {
    setLimit(client, new Limit(limit, window, false));
  }

  void configureSliding(String client, int limit, int window) {
    setLimit(client, new Limit(limit, window, true));
  }

  private void setLimit(String client, Limit limit) {
    clients.put(client, new Client(limit));
  }

  boolean allow(int time, String client) {
    return allowCost(time, client, 1);
  }

  Integer remaining(int time, String client) {
    Client c = clients.get(client);
    return c == null ? null : c.own.remaining(time);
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
    TreeMap<Integer, Integer> totals = new TreeMap<>();
    for (Use u : c.own.uses) totals.merge(u.time / c.own.window * c.own.window, u.cost, Integer::sum);
    Integer best = null;
    for (int start : totals.keySet()) if (best == null || totals.get(start) > totals.get(best)) best = start;
    return best;
  }

  boolean allowCost(int time, String client, int cost) {
    Client c = clients.get(client);
    if (c == null || c.own.remaining(time) < cost) {
      refusals.merge(client, 1, Integer::sum);
      return false;
    }
    c.own.uses.add(new Use(time, cost));
    return true;
  }

  Integer retryAfter(int time, String client, int cost) {
    Client c = clients.get(client);
    if (c == null || cost > c.own.limit) return null;
    return c.own.opensAt(time, cost) - time;
  }
}
