import java.util.*;

class RateLimiter {

  /** One allowed request. */
  private static class Use {
    final int time;
    final int cost;
    Limit group; // the group limit it was also charged to, if any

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
    String group;

    Client(Limit own) {
      this.own = own;
    }
  }

  private final Map<String, Client> clients = new HashMap<>();
  private final Map<String, Integer> refusals = new HashMap<>();
  private final Map<String, Limit> groups = new HashMap<>();

  void configure(String client, int limit, int window) {
    setLimit(client, new Limit(limit, window, false));
  }

  void configureSliding(String client, int limit, int window) {
    setLimit(client, new Limit(limit, window, true));
  }

  private void setLimit(String client, Limit limit) {
    Client next = new Client(limit);
    Client old = clients.put(client, next);
    if (old != null) next.group = old.group;
  }

  boolean allow(int time, String client) {
    return allowCost(time, client, 1);
  }

  Integer remaining(int time, String client) {
    List<Limit> limits = limitsOf(client);
    return limits.isEmpty() ? null : limits.stream().mapToInt(l -> l.remaining(time)).min().getAsInt();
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
    List<Limit> limits = limitsOf(client);
    if (limits.isEmpty() || limits.stream().anyMatch(l -> l.remaining(time) < cost)) {
      refusals.merge(client, 1, Integer::sum);
      return false;
    }
    Use use = new Use(time, cost);
    for (Limit l : limits) l.uses.add(use);
    if (limits.size() > 1) use.group = limits.get(1);
    return true;
  }

  Integer retryAfter(int time, String client, int cost) {
    List<Limit> limits = limitsOf(client);
    if (limits.isEmpty() || limits.stream().anyMatch(l -> cost > l.limit)) return null;
    // With nothing else sent, room only grows, so the later opening suits both.
    return limits.stream().mapToInt(l -> l.opensAt(time, cost)).max().getAsInt() - time;
  }

  void configureGroup(String group, int limit, int window) {
    groups.put(group, new Limit(limit, window, true));
  }

  boolean join(String client, String group) {
    if (!clients.containsKey(client) || !groups.containsKey(group)) return false;
    clients.get(client).group = group;
    return true;
  }

  int refund(int time, String client) {
    Client c = clients.get(client);
    if (c == null || c.own.uses.isEmpty()) return 0;
    Use last = c.own.uses.get(c.own.uses.size() - 1);
    if (c.own.leaves(last) <= time) return 0;
    c.own.uses.remove(last);
    if (last.group != null) last.group.uses.remove(last); // harmless if that group was reset
    return last.cost;
  }

  /** The client's own limit, then its group's. Empty if not configured. */
  private List<Limit> limitsOf(String client) {
    Client c = clients.get(client);
    if (c == null) return List.of();
    return c.group == null ? List.of(c.own) : List.of(c.own, groups.get(c.group));
  }
}
