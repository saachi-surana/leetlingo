import java.util.HashMap;
import java.util.Map;

/** Locks accounts after repeated failures. */
class LoginLimit {
  private static final int MAX_FAILURES = 3;
  private final Map<String, Integer> failures = new HashMap<>();

  void fail(String user) {
    failures.merge(user, 1, Integer::sum);
  }

  void succeed(String user) {
    failures.remove(user);
  }

  boolean isLocked(String user) {
    return failures.getOrDefault(user, 0) >= MAX_FAILURES;
  }
}
