import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * One charging station. Callers give all times in minutes since Monday 0:00 UTC.
 * Prices depend on the local time.
 */
class Charging {
  private static final int DAY = 24 * 60;
  private static final int NIGHT_BEGINS = 22 * 60;
  private static final int NIGHT_LENGTH = 8 * 60;

  private static final int DAY_CENTS = 4;
  private static final int NIGHT_CENTS = 2;

  private static final int FREE_MINUTES = 15;
  private static final int BLOCKING_CENTS = 10;

  /** From the plug going in to the plug coming out. */
  record Visit(String car, int start, int end) {}

  private final int aheadOfUtc;
  private final Map<String, Integer> pluggedIn = new HashMap<>();
  private final Map<String, Integer> fullSince = new HashMap<>();
  private final Map<String, Integer> owed = new HashMap<>();
  private final List<Visit> visits = new ArrayList<>();

  Charging(int aheadOfUtc) {
    this.aheadOfUtc = aheadOfUtc;
  }

  boolean plugIn(String car, int minute) {
    return pluggedIn.putIfAbsent(car, minute) == null;
  }

  boolean full(String car, int minute) {
    if (!pluggedIn.containsKey(car)) return false;
    fullSince.put(car, minute);
    return true;
  }

  Integer unplug(String car, int minute) {
    Integer start = pluggedIn.remove(car);
    if (start == null) return null;
    visits.add(new Visit(car, start, minute));

    Integer full = fullSince.remove(car);
    int stopped = full == null ? minute : full;
    int cents = chargingCents(start + aheadOfUtc, stopped + aheadOfUtc) + blockingCents(stopped, minute);
    owed.merge(car, cents, Integer::sum);
    return cents;
  }

  int owes(String car) {
    return owed.getOrDefault(car, 0);
  }

  /** For the overview: how long cars were plugged in on this day. */
  int minutesOn(int day) {
    int midnight = day * DAY - aheadOfUtc; // in UTC, like the visits
    int minutes = 0;
    for (Visit v : visits) minutes += overlap(v.start(), v.end(), midnight, midnight + DAY);
    return minutes;
  }

  /** Both times are local. */
  private static int chargingCents(int start, int end) {
    int night = nightMinutes(start, end);
    int day = end - start - night;
    return day * DAY_CENTS + night * NIGHT_CENTS;
  }

  private static int nightMinutes(int start, int end) {
    int minutes = 0;
    // Begin with the evening before: its night reaches into the first day.
    for (int evening = (start / DAY - 1) * DAY + NIGHT_BEGINS; evening < end; evening += DAY) {
      minutes += overlap(start, end, evening, evening + NIGHT_LENGTH);
    }
    return minutes;
  }

  private static int blockingCents(int full, int end) {
    int cents = 0;
    for (int minute = full + FREE_MINUTES; minute < end; minute++) cents += BLOCKING_CENTS;
    return cents;
  }

  /** How many minutes two spans of time have in common. */
  private static int overlap(int start, int end, int otherStart, int otherEnd) {
    return Math.max(0, Math.min(end, otherEnd) - Math.max(start, otherStart));
  }
}
