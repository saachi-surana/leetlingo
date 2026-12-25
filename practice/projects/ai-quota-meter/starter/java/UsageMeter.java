import java.util.*;

/** Measures machine usage and calculates bills. */
class UsageMeter {
  private static final int FREE_MINUTES = 600;
  private static final int STANDARD_MINUTES = 6000;

  private final Map<String, Integer> running = new HashMap<>(); // machine -> start time
  private final Map<String, Integer> used = new HashMap<>(); // customer -> minutes

  boolean start(int time, String customer, String machine) {
    if (running.containsKey(machine)) return false;
    running.put(machine, time);
    return true;
  }

  Integer stop(int time, String customer, String machine) {
    Integer started = running.remove(machine);
    if (started == null) return null;
    int length = time - started;
    used.merge(customer, length, Integer::sum);
    return length;
  }

  /** Total minutes used so far. */
  int minutes(int time, String customer) {
    return used.getOrDefault(customer, 0);
  }

  /** The first 600 minutes are free, then 2 cents, then 1 cent. */
  int bill(int time, String customer) {
    int minutes = minutes(time, customer);
    if (minutes < FREE_MINUTES) return 0;
    if (minutes < STANDARD_MINUTES) return (minutes - FREE_MINUTES) * 2;
    return (STANDARD_MINUTES - FREE_MINUTES) * 2 + (minutes - STANDARD_MINUTES);
  }
}
