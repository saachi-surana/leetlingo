import java.util.*;

/** Measures machine usage and calculates bills. */
class UsageMeter {
  private static final int FREE = 600;
  private static final int STANDARD = 6000; // minutes at the standard price, after the free ones

  private static class Customer {
    final Map<String, Integer> running = new HashMap<>(); // machine -> start time
    final Map<String, Integer> used = new TreeMap<>(); // machine -> minutes of finished runs
    Integer budget;
    Integer stoppedAt; // when the budget last stopped the machines

    int minutesAt(int time) {
      int total = 0;
      for (int m : used.values()) total += m;
      for (int started : running.values()) total += time - started;
      return total;
    }

    int stop(int time, String machine) {
      int length = time - running.remove(machine);
      used.merge(machine, length, Integer::sum);
      return length;
    }

    /** The last minute at which the bill is within the budget, or null. */
    Integer runsOutAt(int time) {
      if (budget == null || running.isEmpty()) return null;
      int last = time;
      while (cost(minutesAt(last + 1)) <= budget) last++;
      return last;
    }
  }

  private final Map<String, Customer> customers = new HashMap<>();

  private Customer customer(int time, String name) {
    Customer c = customers.computeIfAbsent(name, k -> new Customer());
    // Walk from the last known time, so that a stop lands on the right minute.
    Integer limit = c.runsOutAt(lastTime(c, time));
    if (limit != null && limit < time) {
      for (String machine : List.copyOf(c.running.keySet())) c.stop(limit, machine);
      c.stoppedAt = limit;
    }
    return c;
  }

  /** A time at which the customer was surely within the budget. */
  private static int lastTime(Customer c, int time) {
    int latest = 0;
    for (int started : c.running.values()) latest = Math.max(latest, started);
    return Math.min(latest, time);
  }

  boolean start(int time, String customer, String machine) {
    Customer c = customer(time, customer);
    if (c.budget != null && cost(c.minutesAt(time) + 1) > c.budget) return false;
    return c.running.putIfAbsent(machine, time) == null;
  }

  Integer stop(int time, String customer, String machine) {
    Customer c = customer(time, customer);
    return c.running.containsKey(machine) ? c.stop(time, machine) : null;
  }

  int minutes(int time, String customer) {
    return customer(time, customer).minutesAt(time);
  }

  int bill(int time, String customer) {
    return cost(minutes(time, customer));
  }

  private static int cost(int minutes) {
    int paid = Math.max(0, minutes - FREE);
    return Math.min(paid, STANDARD) * 2 + Math.max(0, paid - STANDARD);
  }

  void setBudget(int time, String customer, int cents) {
    Customer c = customer(time, customer);
    c.budget = cents;
    // A budget below the current bill stops everything now, not in the past.
    if (cost(c.minutesAt(time)) > cents) {
      for (String machine : List.copyOf(c.running.keySet())) c.stop(time, machine);
      c.stoppedAt = time;
    }
  }

  Integer runsOutAt(int time, String customer) {
    Customer c = customer(time, customer);
    return c.running.isEmpty() ? c.stoppedAt : c.runsOutAt(time);
  }

  List<String> topMachines(int time, String customer, int n) {
    Customer c = customer(time, customer);
    Map<String, Integer> totals = new TreeMap<>(c.used);
    c.running.forEach((machine, started) -> totals.merge(machine, time - started, Integer::sum));
    return totals.entrySet().stream()
        .sorted(Map.Entry.<String, Integer>comparingByValue(Comparator.reverseOrder()).thenComparing(Map.Entry.comparingByKey()))
        .limit(n)
        .map(e -> e.getKey() + ":" + e.getValue())
        .toList();
  }
}
