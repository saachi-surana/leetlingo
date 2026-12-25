import java.util.*;

/** Measures machine usage and calculates bills. */
class UsageMeter {
  private static final int FREE = 600;
  private static final int STANDARD = 6000; // minutes at the standard price, after the free ones

  private static class Customer {
    final Map<String, Integer> running = new HashMap<>(); // machine -> start time
    final Map<String, Integer> used = new TreeMap<>(); // machine -> minutes of finished runs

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
  }

  private final Map<String, Customer> customers = new HashMap<>();

  private Customer customer(int time, String name) {
    Customer c = customers.computeIfAbsent(name, k -> new Customer());
    return c;
  }

  boolean start(int time, String customer, String machine) {
    Customer c = customer(time, customer);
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
}
