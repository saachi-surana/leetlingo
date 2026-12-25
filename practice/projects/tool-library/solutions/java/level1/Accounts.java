import java.util.HashMap;
import java.util.Map;

/** What members owe, in cents. */
class Accounts {
  private static final int MAX_LATE_FEE = 2000;
  private static final int BLOCKED_FROM = 500;

  private final Map<String, Integer> owed = new HashMap<>();

  void chargeLate(Member member, int days, int dailyFee) {
    int fee = Math.min(days * dailyFee, MAX_LATE_FEE);
    if (member.isPlus()) fee /= 2;
    owed.merge(member.name(), fee, Integer::sum);
  }

  int owedBy(String name) {
    return owed.getOrDefault(name, 0);
  }

  /** Returns what is still owed. */
  int pay(String name, int cents) {
    owed.put(name, Math.max(0, owedBy(name) - cents));
    return owedBy(name);
  }

  boolean isBlocked(String name) {
    return owedBy(name) >= BLOCKED_FROM;
  }
}
